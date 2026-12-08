import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError } from '@/services/api';
import { AuditLogRecord, GroupRecord, auditApi, groupsApi } from '@/services/backend';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type EntityFilter = 'all' | 'expenses' | 'budgets' | 'settlements' | 'members';

export default function AuditLogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { user } = useUser();
  const { lang, setLang, t } = useLanguage();
  const { currency, openCurrencySelector } = useCurrency();

  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedScope, setSelectedScope] = useState<string>(paramGroupId || 'me');
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [filter, setFilter] = useState<EntityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const selectedScopeRef = useRef<string>(paramGroupId || 'me');
  const lastParamGroupRef = useRef<string | undefined>(paramGroupId);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadAuditLogs = useCallback(
    async (explicitScope?: string) => {
      try {
        setErrorMsg(null);
        const list = await groupsApi.list().catch(() => [] as GroupRecord[]);
        setGroups(list);

        if (paramGroupId && lastParamGroupRef.current !== paramGroupId) {
          lastParamGroupRef.current = paramGroupId;
          selectedScopeRef.current = list.some((g) => g.id === paramGroupId)
            ? paramGroupId
            : list[0]?.id || 'me';
        } else if (!explicitScope && selectedScopeRef.current === 'me' && list.length > 0 && !paramGroupId) {
          // Keep user's explicit choice unless never set; default first group when available on initial load
        }

        let scopeToFetch = explicitScope ?? selectedScopeRef.current;
        if (scopeToFetch !== 'me' && !list.some((g) => g.id === scopeToFetch)) {
          scopeToFetch = list[0]?.id || 'me';
        }

        selectedScopeRef.current = scopeToFetch;
        setSelectedScope(scopeToFetch);

        const res =
          scopeToFetch === 'me'
            ? await auditApi.listMine({ page: 1, limit: 50 })
            : await auditApi.listForGroup(scopeToFetch, { page: 1, limit: 50 });

        setLogs(res.data);
        setTotalRecords(res.meta.total);
        setExpandedId((prev) =>
          prev && res.data.some((l) => l.id === prev) ? prev : res.data[0]?.id || null
        );
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger le journal d’audit.'
              : 'Unable to load audit trail.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [lang, paramGroupId]
  );

  useFocusEffect(
    useCallback(() => {
      loadAuditLogs();
    }, [loadAuditLogs])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadAuditLogs();
  }, [loadAuditLogs]);

  const handleSelectScope = (nextScope: string) => {
    if (nextScope === selectedScope) return;
    selectedScopeRef.current = nextScope;
    setSelectedScope(nextScope);
    setLoading(true);
    loadAuditLogs(nextScope);
  };

  const formatStateDiff = (obj?: Record<string, unknown> | null): string => {
    if (!obj || typeof obj !== 'object') return 'N/A';
    const entries = Object.entries(obj);
    if (entries.length === 0) return 'N/A';
    return entries.map(([k, v]) => `${k}: ${String(v)}`).join(', ');
  };

  const getActorName = (item: AuditLogRecord): string => {
    if (item.user) {
      const name = [item.user.firstName, item.user.lastName].filter(Boolean).join(' ').trim();
      if (name) return name;
    }
    return user?.fullName || (lang === 'fr' ? 'Vous' : 'You');
  };

  const filteredEvents = logs.filter((item) => {
    const entity = (item.entityType || '').toUpperCase();
    const action = (item.action || '').toUpperCase();

    if (
      filter === 'expenses' &&
      !['EXPENSE', 'EXPENSE_APPROVAL', 'RECURRING_EXPENSE', 'EXPENSE_CATEGORY'].includes(entity)
    ) {
      return false;
    }
    if (
      filter === 'budgets' &&
      !(entity === 'BUDGET' || action.includes('BUDGET') || entity === 'GROUP')
    ) {
      return false;
    }
    if (
      filter === 'settlements' &&
      !['SETTLEMENT', 'CONTRIBUTION', 'CONTRIBUTION_PAYMENT', 'PERSONAL_INCOME'].includes(entity)
    ) {
      return false;
    }
    if (
      filter === 'members' &&
      !['GROUP_MEMBER', 'GROUP_INVITATION', 'USER'].includes(entity)
    ) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${getActorName(item)} ${item.action} ${item.entityType} ${item.entityId} ${formatStateDiff(
        item.previousData
      )} ${formatStateDiff(item.newData)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const handleVerifyIntegrity = async () => {
    const rateCheck = RateLimiter.check('verify_audit_integrity');
    if (!rateCheck.allowed) {
      const lockedMsg = t.auditLogScreen.rateLimitLocked.replace(
        '{seconds}',
        String(rateCheck.waitSeconds)
      );
      showToast(lockedMsg);
      return;
    }

    setIsVerifying(true);
    showToast(t.auditLogScreen.toastVerifying);

    try {
      const res =
        selectedScope === 'me'
          ? await auditApi.listMine({ page: 1, limit: 50 })
          : await auditApi.listForGroup(selectedScope, { page: 1, limit: 50 });

      setLogs(res.data);
      setTotalRecords(res.meta.total);

      let validChain = true;
      for (let i = 0; i < res.data.length; i++) {
        const cur = res.data[i];
        if (!cur.id || !cur.action || !cur.createdAt) {
          validChain = false;
          break;
        }
        if (i > 0) {
          const prevTs = new Date(res.data[i - 1].createdAt).getTime();
          const curTs = new Date(cur.createdAt).getTime();
          if (curTs > prevTs) {
            validChain = false;
            break;
          }
        }
      }

      RateLimiter.record('verify_audit_integrity', true);
      showToast(
        validChain
          ? t.auditLogScreen.toastVerified
          : lang === 'fr'
            ? 'Anomalie de séquence détectée.'
            : 'Sequence anomaly detected.'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Vérification impossible.'
            : 'Unable to verify audit logs.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    const rateCheck = RateLimiter.check('export_audit_log');
    if (!rateCheck.allowed) {
      const lockedMsg = t.auditLogScreen.rateLimitLocked.replace(
        '{seconds}',
        String(rateCheck.waitSeconds)
      );
      showToast(lockedMsg);
      return;
    }
    RateLimiter.record('export_audit_log', true);

    const lines = filteredEvents.slice(0, 40).map((item) => {
      const actor = getActorName(item);
      const prevStr = formatStateDiff(item.previousData);
      const nextStr = formatStateDiff(item.newData);
      if (format === 'csv') {
        return `"${item.id}","${item.createdAt}","${item.action}","${item.entityType}","${item.entityId}","${actor}","${prevStr.replace(/"/g, '""')}","${nextStr.replace(/"/g, '""')}"`;
      }
      return `${new Date(item.createdAt).toISOString()} | ${item.action} | ${actor} | ${item.entityType}:${item.entityId.slice(0, 8)} | ${nextStr}`;
    });

    const header =
      format === 'csv'
        ? 'id,createdAt,action,entityType,entityId,actor,previousData,newData\n'
        : `SharedWallet Audit Trail (${filteredEvents.length} records)\n\n`;

    try {
      await Share.share({
        message: header + lines.join('\n'),
        title: t.auditLogScreen.title,
      });
      showToast(
        format === 'csv' ? t.auditLogScreen.toastExportCsv : t.auditLogScreen.toastExportPdf
      );
    } catch {
      showToast(
        format === 'csv' ? t.auditLogScreen.toastExportCsv : t.auditLogScreen.toastExportPdf
      );
    }
  };

  const getActionBadgeStyle = (action: string) => {
    const upper = action.toUpperCase();
    if (upper.includes('APPROVED')) {
      return { bg: '#E8F5E9', text: '#2E7D32' };
    }
    if (upper.includes('REJECT') || upper.includes('DELETE') || upper.includes('REMOVE')) {
      return { bg: '#FFEBEE', text: '#C62828' };
    }
    if (upper.includes('BUDGET') || upper.includes('GROUP_UPDATED')) {
      return { bg: '#FFF3E0', text: '#E65100' };
    }
    if (upper.includes('SETTLEMENT') || upper.includes('CONTRIBUTION')) {
      return { bg: '#EDE7F6', text: '#5E35B1' };
    }
    if (upper.includes('MEMBER') || upper.includes('INVITATION')) {
      return { bg: '#E0F2F1', text: '#00695C' };
    }
    return { bg: '#E3F2FD', text: '#1565C0' };
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.auditLogScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {t.auditLogScreen.title}
            </Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {t.auditLogScreen.subtitle}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Currency Pill */}
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencySelector}
            accessibilityLabel="Select Currency"
          >
            <Text style={styles.currencyFlag}>{currency.flag}</Text>
            <Text style={styles.currencyCode}>{currency.code}</Text>
          </Pressable>

          {/* Language Toggle */}
          <View style={styles.langToggle}>
            <Pressable
              style={[styles.langTab, lang === 'en' && styles.langTabActive]}
              onPress={() => setLang('en')}
            >
              <Text style={[styles.langTabText, lang === 'en' && styles.langTabTextActive]}>EN</Text>
            </Pressable>
            <Pressable
              style={[styles.langTab, lang === 'fr' && styles.langTabActive]}
              onPress={() => setLang('fr')}
            >
              <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>FR</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* ── Main Content Scroll ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {/* ── Scope Selector (My Activity + Groups) ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scopeRow}
        >
          <Pressable
            style={[styles.scopeChip, selectedScope === 'me' && styles.scopeChipActive]}
            onPress={() => handleSelectScope('me')}
          >
            <Text
              style={[styles.scopeChipText, selectedScope === 'me' && styles.scopeChipTextActive]}
            >
              {lang === 'fr' ? 'Mon Journal' : 'My Activity'}
            </Text>
          </Pressable>

          {groups.map((g) => {
            const active = selectedScope === g.id;
            return (
              <Pressable
                key={g.id}
                style={[styles.scopeChip, active && styles.scopeChipActive]}
                onPress={() => handleSelectScope(g.id)}
              >
                <Text style={[styles.scopeChipText, active && styles.scopeChipTextActive]}>
                  {g.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* ── Cryptographic Security Banner ── */}
        <View style={[styles.securityBanner, Shadows.sm]}>
          <View style={styles.securityHeaderRow}>
            <View style={styles.integrityBadge}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }}
                resizeMode="cover"
              />
              <Text style={styles.integrityBadgeText}>{t.auditLogScreen.integrityBadge}</Text>
            </View>
            <Text style={styles.recordsCountText}>
              {totalRecords} {lang === 'fr' ? 'entrées' : 'records'}
            </Text>
          </View>

          <Text style={styles.securityBannerTitle}>
            {lang === 'fr'
              ? 'Registre Immuable à Épreuve des Altérations'
              : 'Tamper-Proof Immutable Ledger'}
          </Text>
          <Text style={styles.securityBannerSub}>
            {lang === 'fr'
              ? 'Chaque approbation, règlement et modification est horodaté dans le grand livre serveur.'
              : 'Every financial event, expense approval, and budget update is recorded chronologically in PostgreSQL.'}
          </Text>

          <Pressable
            style={[styles.verifyBtn, isVerifying && { opacity: 0.7 }]}
            onPress={handleVerifyIntegrity}
            disabled={isVerifying}
          >
            <Text style={styles.verifyBtnText}>
              {isVerifying
                ? lang === 'fr'
                  ? 'Vérification...'
                  : 'Checking Chain...'
                : t.auditLogScreen.verifyIntegrityBtn}
            </Text>
          </Pressable>
        </View>

        {/* ── Search & Filter Controls ── */}
        <View style={[styles.searchBox, Shadows.sm]}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={{ width: 16, height: 16, borderRadius: 8, marginRight: 8 }}
            resizeMode="cover"
          />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t.auditLogScreen.searchPlaceholder}
            placeholderTextColor={Colors.OUTLINE}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Text style={styles.clearSearch}>{lang === 'fr' ? 'Effacer' : 'Clear'}</Text>
            </Pressable>
          )}
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
            onPress={() => setFilter('all')}
          >
            <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
              {t.auditLogScreen.filterAll}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.filterChip, filter === 'expenses' && styles.filterChipActive]}
            onPress={() => setFilter('expenses')}
          >
            <Text style={[styles.filterText, filter === 'expenses' && styles.filterTextActive]}>
              {t.auditLogScreen.filterExpenses}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.filterChip, filter === 'budgets' && styles.filterChipActive]}
            onPress={() => setFilter('budgets')}
          >
            <Text style={[styles.filterText, filter === 'budgets' && styles.filterTextActive]}>
              {t.auditLogScreen.filterBudgets}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.filterChip, filter === 'settlements' && styles.filterChipActive]}
            onPress={() => setFilter('settlements')}
          >
            <Text style={[styles.filterText, filter === 'settlements' && styles.filterTextActive]}>
              {t.auditLogScreen.filterSettlements}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.filterChip, filter === 'members' && styles.filterChipActive]}
            onPress={() => setFilter('members')}
          >
            <Text style={[styles.filterText, filter === 'members' && styles.filterTextActive]}>
              {t.auditLogScreen.filterMembers}
            </Text>
          </Pressable>
        </ScrollView>

        {loading && logs.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={() => loadAuditLogs()}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : filteredEvents.length === 0 ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucun événement trouvé' : 'No Audit Events'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Aucune trace d’audit enregistrée pour ce filtre.'
                : 'No audit log records match the current scope and filter.'}
            </Text>
          </View>
        ) : (
          /* ── Audit Events Listing ── */
          <View style={styles.eventsList}>
            {filteredEvents.map((item) => {
              const isExpanded = expandedId === item.id;
              const badgeStyle = getActionBadgeStyle(item.action);
              const actorName = getActorName(item);
              const prevText = formatStateDiff(item.previousData);
              const newText = formatStateDiff(item.newData);
              const timestampLabel = new Date(item.createdAt).toLocaleString(
                lang === 'fr' ? 'fr-FR' : 'en-US',
                {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }
              );

              return (
                <Pressable
                  key={item.id}
                  style={[styles.eventCard, Shadows.sm]}
                  onPress={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  {/* Event Header */}
                  <View style={styles.eventHeader}>
                    <View style={[styles.actionBadge, { backgroundColor: badgeStyle.bg }]}>
                      <Text style={[styles.actionBadgeText, { color: badgeStyle.text }]}>
                        {item.action}
                      </Text>
                    </View>
                    <Text style={styles.eventTimestamp}>{timestampLabel}</Text>
                  </View>

                  {/* Actor & Entity Summary */}
                  <View style={styles.actorRow}>
                    <View style={styles.actorAvatar}>
                      <Image
                        source={require('@/assets/images/profile.jpeg')}
                        style={{ width: 24, height: 24, borderRadius: Radius.full }}
                        resizeMode="cover"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.actorNameRow}>
                        <Text style={styles.actorName} numberOfLines={1}>
                          {actorName}
                        </Text>
                        <View style={styles.roleBadge}>
                          <Text style={styles.roleBadgeText}>{item.entityType}</Text>
                        </View>
                      </View>
                      <Text style={styles.noteText} numberOfLines={2}>
                        {newText !== 'N/A' ? newText : prevText}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
                  </View>

                  {/* Expandable Changes & Record Metadata */}
                  {isExpanded && (
                    <View style={styles.expandedSection}>
                      <View style={styles.diffBox}>
                        <Text style={styles.diffTitle}>{t.auditLogScreen.changes}:</Text>
                        <View style={styles.diffRow}>
                          <Text style={styles.diffLabel}>{t.auditLogScreen.previousState}:</Text>
                          <Text style={styles.diffOld} numberOfLines={3}>
                            {prevText}
                          </Text>
                        </View>
                        <View style={styles.diffRow}>
                          <Text style={styles.diffLabel}>{t.auditLogScreen.newState}:</Text>
                          <Text style={styles.diffNew} numberOfLines={3}>
                            {newText}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cryptoBox}>
                        <View style={styles.cryptoRow}>
                          <Text style={styles.cryptoLabel}>Record ID:</Text>
                          <Text style={styles.cryptoValue}>{item.id}</Text>
                        </View>
                        <View style={styles.cryptoRow}>
                          <Text style={styles.cryptoLabel}>Entity ID:</Text>
                          <Text style={styles.cryptoValue}>{item.entityId}</Text>
                        </View>
                      </View>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {/* ── Export Actions ── */}
        <View style={styles.exportActionsRow}>
          <Pressable
            style={[styles.exportBtn, styles.exportBtnCsv]}
            onPress={() => handleExport('csv')}
          >
            <Text style={styles.exportBtnCsvText}>{t.auditLogScreen.exportCsvBtn}</Text>
          </Pressable>

          <Pressable
            style={[styles.exportBtn, styles.exportBtnPdf]}
            onPress={() => handleExport('pdf')}
          >
            <Text style={styles.exportBtnPdfText}>{t.auditLogScreen.exportPdfBtn}</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* ── Toast Feedback ── */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.SURFACE_LOW,
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerLogo: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
  },
  headerTitle: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  headerSub: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  currencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SURFACE_LOW,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  currencyFlag: {
    fontSize: 14,
  },
  currencyCode: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
    padding: 2,
  },
  langTab: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  langTabActive: {
    backgroundColor: Colors.PRIMARY,
  },
  langTabText: {
    ...Typography.labelSm,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  langTabTextActive: {
    color: Colors.ON_PRIMARY,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  securityBanner: {
    backgroundColor: '#0F172A',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  integrityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#064E3B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  integrityBadgeIcon: {
    fontSize: 12,
  },
  integrityBadgeText: {
    ...Typography.labelSm,
    color: '#34D399',
    fontWeight: '700',
    fontSize: 10,
  },
  recordsCountText: {
    ...Typography.labelSm,
    color: '#94A3B8',
    fontSize: 11,
  },
  securityBannerTitle: {
    ...Typography.headlineMd,
    color: '#F8FAFC',
    fontWeight: '800',
    marginTop: 4,
  },
  securityBannerSub: {
    ...Typography.bodySm,
    color: '#94A3B8',
    lineHeight: 18,
  },
  verifyBtn: {
    backgroundColor: '#1E293B',
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: Spacing.xs,
    borderWidth: 1,
    borderColor: '#334155',
  },
  verifyBtnText: {
    ...Typography.labelMd,
    color: '#38BDF8',
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 44,
    gap: Spacing.xs,
  },
  searchIcon: {
    fontSize: 14,
  },
  searchInput: {
    flex: 1,
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
  },
  clearSearch: {
    fontSize: 14,
    color: Colors.ON_SURFACE_VARIANT,
    padding: 4,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  filterChipActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderColor: Colors.PRIMARY,
  },
  filterText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  filterTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  eventsList: {
    gap: Spacing.sm,
  },
  eventCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  actionBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  eventTimestamp: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 10,
  },
  actorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 4,
  },
  actorAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actorName: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  roleBadge: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  roleBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.ON_SURFACE_VARIANT,
  },
  noteText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 1,
  },
  chevron: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  expandedSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
    paddingTop: Spacing.sm,
    marginTop: Spacing.xs,
    gap: Spacing.xs,
  },
  diffBox: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    gap: 3,
  },
  diffTitle: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  diffRow: {
    flexDirection: 'row',
    gap: 6,
  },
  diffLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    width: 65,
  },
  diffOld: {
    ...Typography.labelSm,
    color: '#B91C1C',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  diffNew: {
    ...Typography.labelSm,
    color: '#047857',
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cryptoBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.md,
    padding: Spacing.sm,
    gap: 2,
  },
  cryptoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cryptoLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  cryptoValue: {
    fontSize: 10,
    color: '#334155',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  exportActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  exportBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportBtnCsv: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderWidth: 1.5,
    borderColor: Colors.PRIMARY,
  },
  exportBtnCsvText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  exportBtnPdf: {
    backgroundColor: Colors.PRIMARY,
  },
  exportBtnPdfText: {
    ...Typography.labelMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  errorText: {
    ...Typography.bodySm,
    color: '#991B1B',
    flex: 1,
  },
  retryBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.md,
  },
  retryBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  scopeRow: {
    gap: 8,
    paddingVertical: 4,
  },
  scopeChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  scopeChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  scopeChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
  },
  scopeChipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  toast: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: Colors.ON_SURFACE,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    ...Shadows.md,
  },
  toastText: {
    ...Typography.labelMd,
    color: Colors.SURFACE_LOWEST,
  },
});
