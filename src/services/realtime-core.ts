export type RealtimeEventType =
  | 'CONNECTED'
  | 'HEARTBEAT'
  | 'NOTIFICATION_CREATED'
  | 'EXPENSE_CHANGED'
  | 'CONTRIBUTION_CHANGED'
  | 'SETTLEMENT_CHANGED'
  | 'GROUP_CHANGED';

export interface RealtimeServerEvent {
  id: string;
  type: RealtimeEventType;
  timestamp: string;
  groupId?: string;
  entityId?: string;
  action?: string;
  titleEn?: string;
  titleFr?: string;
  messageEn?: string;
  messageFr?: string;
  data?: Record<string, unknown>;
}

const VALID_REALTIME_TYPES = new Set<RealtimeEventType>([
  'CONNECTED',
  'HEARTBEAT',
  'NOTIFICATION_CREATED',
  'EXPENSE_CHANGED',
  'CONTRIBUTION_CHANGED',
  'SETTLEMENT_CHANGED',
  'GROUP_CHANGED',
]);

function isRealtimeServerEvent(value: unknown): value is RealtimeServerEvent {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.type === 'string' &&
    VALID_REALTIME_TYPES.has(candidate.type as RealtimeEventType) &&
    typeof candidate.timestamp === 'string'
  );
}

export function parseSseChunk(buffer: string): {
  events: RealtimeServerEvent[];
  remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const frames = normalized.split('\n\n');
  const remainder = frames.pop() ?? '';
  const events: RealtimeServerEvent[] = [];

  for (const frame of frames) {
    const trimmed = frame.trim();
    if (!trimmed) continue;

    const lines = frame.split('\n');
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith(':')) continue;
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) continue;
    const rawData = dataLines.join('\n').trim();
    if (!rawData) continue;

    try {
      const parsed = JSON.parse(rawData);
      if (isRealtimeServerEvent(parsed)) {
        events.push(parsed);
      }
    } catch {
      // Ignore malformed JSON frames cleanly
    }
  }

  return { events, remainder };
}

export function computeReconnectDelayMs(
  attempt: number,
  baseMs = 1000,
  maxMs = 30000,
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const delay = baseMs * Math.pow(2, safeAttempt);
  return Math.min(maxMs, delay);
}

export function formatRealtimeBannerText(
  event: RealtimeServerEvent,
  lang: 'en' | 'fr',
): { title: string; message: string } | null {
  if (event.type !== 'NOTIFICATION_CREATED') {
    return null;
  }

  const isFr = lang === 'fr';
  const title = isFr
    ? event.titleFr || event.titleEn || 'Nouvelle notification'
    : event.titleEn || event.titleFr || 'New Notification';
  const message = isFr
    ? event.messageFr || event.messageEn || 'Mise à jour de votre portefeuille.'
    : event.messageEn || event.messageFr || 'Your wallet ledger has an update.';

  return { title, message };
}
