import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useOfflineSync } from '@/context/offline-sync-context';
import type { QueuedOperation } from '@/services/offline-queue';

interface OfflineQueueModalProps {
  visible: boolean;
  onClose: () => void;
}

export function OfflineQueueModal({ visible, onClose }: OfflineQueueModalProps) {
  const { lang } = useLanguage();
  const { formatMinorUnits } = useCurrency();
  const {
    operations,
    pendingCount,
    failedCount,
    isSyncing,
    isOnline,
    lastSyncedAt,
    syncNow,
    retryOperation,
    discardOperation,
    clearFailed,
  } = useOfflineSync();

  const isFr = lang === 'fr';

  const formatEntityLabel = (entityType: QueuedOperation['entityType']) => {
    switch (entityType) {
      case 'EXPENSE':
        return isFr ? 'Dépense' : 'Expense';
      case 'CONTRIBUTION_PAYMENT':
        return isFr ? 'Cotisation' : 'Contribution';
      case 'SETTLEMENT':
        return isFr ? 'Règlement' : 'Settlement';
    }
  };

  const formatStatusBadge = (status: QueuedOperation['status']) => {
    switch (status) {
      case 'SYNCING':
        return {
          label: isFr ? 'Synchro...' : 'Syncing...',
          bg: Colors.PRIMARY_FIXED,
          text: Colors.PRIMARY_DARK,
        };
      case 'FAILED':
        return {
          label: isFr ? 'Échec' : 'Failed',
          bg: Colors.ERROR_CONTAINER,
          text: Colors.ON_ERROR_CONTAINER,
        };
      case 'PENDING':
      default:
        return {
          label: isFr ? 'En attente' : 'Pending',
          bg: Colors.TERTIARY_FIXED,
          text: Colors.TERTIARY,
        };
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(isFr ? 'fr-FR' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const canSync = !isSyncing && operations.length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.sheet, Shadows.lg]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title}>
                {isFr ? 'File de synchronisation' : 'Offline Sync Queue'}
              </Text>
              <Text style={styles.subtitle}>
                {isFr
                  ? 'Relecture idempotente automatique dès reconnexion'
                  : 'Automatic idempotent replay when connected'}
              </Text>
            </View>
            <Pressable
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityLabel={isFr ? 'Fermer' : 'Close'}
            >
              <Text style={styles.closeBtnText}>{isFr ? 'Fermer' : 'Close'}</Text>
            </Pressable>
          </View>

          {/* Status Summary Strip */}
          <View style={styles.statusStrip}>
            <View
              style={[
                styles.connectionPill,
                {
                  backgroundColor: isOnline
                    ? Colors.SECONDARY_CONTAINER
                    : Colors.TERTIARY_FIXED,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: isOnline
                      ? Colors.SECONDARY
                      : Colors.TERTIARY,
                  },
                ]}
              />
              <Text
                style={[
                  styles.connectionText,
                  {
                    color: isOnline
                      ? Colors.ON_SECONDARY_CONTAINER
                      : Colors.TERTIARY,
                  },
                ]}
              >
                {isOnline
                  ? isFr
                    ? 'Serveur joignable'
                    : 'Server reachable'
                  : isFr
                    ? 'Hors ligne'
                    : 'Offline'}
              </Text>
            </View>

            <Text style={styles.summaryMeta}>
              {isFr
                ? `${pendingCount} en attente • ${failedCount} échec(s)`
                : `${pendingCount} pending • ${failedCount} failed`}
            </Text>
          </View>

          {lastSyncedAt && (
            <Text style={styles.lastSyncText}>
              {isFr ? 'Dernière synchro :' : 'Last synced:'}{' '}
              {formatTimestamp(lastSyncedAt)}
            </Text>
          )}

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <Pressable
              style={[
                styles.syncNowBtn,
                !canSync && styles.actionBtnDisabled,
              ]}
              onPress={() => void syncNow({ includeFailed: true })}
              disabled={!canSync}
              accessibilityRole="button"
              accessibilityLabel={isFr ? 'Synchroniser maintenant' : 'Sync now'}
            >
              {isSyncing ? (
                <ActivityIndicator color={Colors.ON_PRIMARY} size="small" />
              ) : (
                <Text style={styles.syncNowBtnText}>
                  {isFr ? 'Synchroniser' : 'Sync Now'}
                </Text>
              )}
            </Pressable>

            {failedCount > 0 && (
              <Pressable
                style={styles.clearFailedBtn}
                onPress={() => void clearFailed()}
                disabled={isSyncing}
                accessibilityRole="button"
              >
                <Text style={styles.clearFailedBtnText}>
                  {isFr ? 'Effacer échecs' : 'Clear Failed'}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Queued Items List */}
          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {operations.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>
                  {isFr ? 'Aucune opération en attente' : 'All caught up'}
                </Text>
                <Text style={styles.emptySub}>
                  {isFr
                    ? 'Les dépenses, cotisations et règlements créés hors ligne apparaîtront ici.'
                    : 'Expenses, contributions, and settlements created offline will appear here.'}
                </Text>
              </View>
            ) : (
              operations.map((op) => {
                const statusBadge = formatStatusBadge(op.status);
                return (
                  <View key={op.operationId} style={styles.opCard}>
                    <View style={styles.opTopRow}>
                      <View style={styles.opBadgesRow}>
                        <View style={styles.entityPill}>
                          <Text style={styles.entityPillText}>
                            {formatEntityLabel(op.entityType)}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.opStatusPill,
                            { backgroundColor: statusBadge.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.opStatusText,
                              { color: statusBadge.text },
                            ]}
                          >
                            {statusBadge.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.opAmount}>
                        {formatMinorUnits(op.amountMinor, op.currency)}
                      </Text>
                    </View>

                    <Text style={styles.opLabel} numberOfLines={2}>
                      {op.label}
                    </Text>

                    <Text style={styles.opMeta}>
                      {formatTimestamp(op.createdAt)}
                      {op.attempts > 0
                        ? isFr
                          ? ` • ${op.attempts} tentative(s)`
                          : ` • ${op.attempts} attempt(s)`
                        : ''}
                    </Text>

                    {op.pendingReceiptFile && (
                      <Text style={styles.receiptPendingText}>
                        {isFr
                          ? 'Reçu photo en attente d’envoi'
                          : 'Receipt image waiting to upload'}
                      </Text>
                    )}

                    {op.lastError && (
                      <View style={styles.errorBox}>
                        <Text style={styles.errorBoxText}>{op.lastError}</Text>
                      </View>
                    )}

                    {op.status !== 'SYNCING' && (
                      <View style={styles.opActionsRow}>
                        {op.status === 'FAILED' && (
                          <Pressable
                            style={styles.rowRetryBtn}
                            onPress={() => void retryOperation(op.operationId)}
                            disabled={isSyncing}
                          >
                            <Text style={styles.rowRetryText}>
                              {isFr ? 'Réessayer' : 'Retry'}
                            </Text>
                          </Pressable>
                        )}
                        <Pressable
                          style={styles.rowDiscardBtn}
                          onPress={() => void discardOperation(op.operationId)}
                          disabled={isSyncing}
                        >
                          <Text style={styles.rowDiscardText}>
                            {isFr ? 'Supprimer' : 'Discard'}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 28, 48, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.SURFACE,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    maxHeight: '85%',
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
  },
  subtitle: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  closeBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  closeBtnText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
  },
  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  connectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  connectionText: {
    ...Typography.labelSm,
    fontWeight: '700',
  },
  summaryMeta: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  lastSyncText: {
    ...Typography.bodySm,
    color: Colors.OUTLINE,
    marginTop: -Spacing.xs,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  syncNowBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.lg,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDisabled: {
    opacity: 0.45,
  },
  syncNowBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
  },
  clearFailedBtn: {
    paddingHorizontal: Spacing.md,
    height: 44,
    borderRadius: Radius.lg,
    backgroundColor: Colors.ERROR_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFailedBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_ERROR_CONTAINER,
  },
  listScroll: {
    maxHeight: 420,
  },
  listContent: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  emptyCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  opCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  opTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  opBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  entityPill: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  entityPillText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  opStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  opStatusText: {
    ...Typography.labelSm,
    fontWeight: '700',
  },
  opAmount: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  opLabel: {
    ...Typography.labelLg,
    color: Colors.ON_SURFACE,
  },
  opMeta: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  receiptPendingText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
  },
  errorBox: {
    backgroundColor: Colors.ERROR_CONTAINER,
    borderRadius: Radius.DEFAULT,
    padding: Spacing.sm,
  },
  errorBoxText: {
    ...Typography.bodySm,
    color: Colors.ON_ERROR_CONTAINER,
  },
  opActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: 2,
  },
  rowRetryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  rowRetryText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  rowDiscardBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  rowDiscardText: {
    ...Typography.labelSm,
    color: Colors.ERROR,
    fontWeight: '700',
  },
});
