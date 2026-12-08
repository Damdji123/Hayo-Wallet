const {
  computeReconnectDelayMs,
  formatRealtimeBannerText,
  parseSseChunk,
} = require('../src/services/realtime-core');

function runTests() {
  console.log('Starting Real-Time SSE Core & Banner Test Suite...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  PASS: ${message}`);
      passed++;
    } else {
      console.error(`  FAIL: ${message}`);
      failed++;
    }
  }

  // 1. SSE Parsing
  console.log('--- 1. SSE Chunk Parsing ---');
  {
    const single = parseSseChunk(
      'data: {"id":"e1","type":"CONNECTED","timestamp":"2026-12-08T10:00:00Z"}\n\n',
    );
    assert(single.events.length === 1 && single.events[0].type === 'CONNECTED', 'Parses single SSE frame');
    assert(single.remainder === '', 'Clears remainder after complete frame');

    const crlfMulti = parseSseChunk(
      ': keepalive comment\r\n\r\ndata: {"id":"e2","type":"HEARTBEAT","timestamp":"2026-12-08T10:00:05Z"}\r\n\r\ndata: {"id":"e3","type":"EXPENSE_CHANGED","timestamp":"2026-12-08T10:00:10Z","entityId":"exp-1"}\r\n\r\ndata: {"partial":true',
    );
    assert(crlfMulti.events.length === 2, 'Handles CRLF multi-frame chunks and ignores comments');
    assert(crlfMulti.events[1].entityId === 'exp-1', 'Preserves event payload properties');
    assert(crlfMulti.remainder === 'data: {"partial":true', 'Retains partial trailing chunk as remainder');

    const malformed = parseSseChunk(
      `${crlfMulti.remainder},broken}\n\n`,
    );
    assert(
      malformed.events.length === 0,
      'Ignores malformed partial JSON safely without throwing',
    );

    const validSplitPart1 = parseSseChunk('data: {"id":"e5","type":"NOTIFICATION_');
    const validSplitPart2 = parseSseChunk(
      `${validSplitPart1.remainder}CREATED","timestamp":"2026-12-08T10:00:20Z","entityId":"n5"}\n\n`,
    );
    assert(
      validSplitPart2.events.length === 1 && validSplitPart2.events[0].id === 'e5',
      'Reassembles SSE event split across multiple chunks',
    );
  }

  // 2. Exponential backoff delay calculation
  console.log('\n--- 2. Reconnect Backoff Timing ---');
  {
    assert(computeReconnectDelayMs(0) === 1000, 'Attempt 0 waits 1000ms');
    assert(computeReconnectDelayMs(1) === 2000, 'Attempt 1 waits 2000ms');
    assert(computeReconnectDelayMs(3) === 8000, 'Attempt 3 waits 8000ms');
    assert(computeReconnectDelayMs(10) === 30000, 'Caps backoff at 30000ms');
    assert(computeReconnectDelayMs(-5) === 1000, 'Clamps negative attempts to base delay');
  }

  // 3. Bilingual banner formatting
  console.log('\n--- 3. Bilingual Banner Formatting ---');
  {
    const hb = formatRealtimeBannerText(
      { id: 'hb', type: 'HEARTBEAT', timestamp: '2026-12-08T10:00:00Z' },
      'en',
    );
    assert(hb === null, 'Returns null banner for silent HEARTBEAT frame');

    const notifEvent = {
      id: 'n1',
      type: 'NOTIFICATION_CREATED',
      timestamp: '2026-12-08T10:00:00Z',
      titleEn: 'Expense Approved',
      titleFr: 'Dépense Validée',
      messageEn: 'Your expense was approved.',
      messageFr: 'Votre dépense a été validée.',
    };

    const enBanner = formatRealtimeBannerText(notifEvent, 'en');
    const frBanner = formatRealtimeBannerText(notifEvent, 'fr');
    assert(
      enBanner && enBanner.title === 'Expense Approved' && enBanner.message === 'Your expense was approved.',
      'Formats English notification banner cleanly',
    );
    assert(
      frBanner && frBanner.title === 'Dépense Validée' && frBanner.message === 'Votre dépense a été validée.',
      'Formats French notification banner cleanly',
    );
  }

  console.log('\n======================================================');
  console.log(`Real-Time Tests Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
