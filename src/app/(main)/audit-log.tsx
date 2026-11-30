import React, { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type EntityFilter = 'all' | 'expenses' | 'budgets' | 'settlements' | 'members';

interface AuditEvent {
  id: string;
  action: 'EXPENSE_APPROVED' | 'EXPENSE_CREATED' | 'BUDGET_MODIFIED' | 'SETTLEMENT_RECORDED' | 'MEMBER_JOINED';
  entityType: 'expense' | 'budget' | 'settlement' | 'member';
  actorName: string;
  actorRole: 'OWNER' | 'ADMIN' | 'MEMBER';
  timestamp: string;
  idempotencyKey: string;
  hashSignature: string;
  previousValue: string;
  newValue: string;
  noteEn: string;
  noteFr: string;
}

const AUDIT_EVENTS: AuditEvent[] = [
  {
    id: 'aud-101',
    action: 'EXPENSE_APPROVED',
    entityType: 'expense',
    actorName: 'Ahmed Mukasa',
    actorRole: 'ADMIN',
    timestamp: '2026-11-13 14:28:44 UTC',
    idempotencyKey: 'idem_exp_9a87f2e1',
    hashSignature: 'SHA-256: 7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069',
    previousValue: 'status: PENDING_APPROVAL',
    newValue: 'status: APPROVED, share: 20,000 UGX',
    noteEn: 'Approved Supermarket weekly grocery expense',
    noteFr: 'Dépense courses hebdomadaires validée',
  },
  {
    id: 'aud-102',
    action: 'BUDGET_MODIFIED',
    entityType: 'budget',
    actorName: 'Sarah Nakato',
    actorRole: 'OWNER',
    timestamp: '2026-11-13 11:15:02 UTC',
    idempotencyKey: 'idem_bud_3b41c099',
    hashSignature: 'SHA-256: 9b2d83c21a60e8d1983bb519e49a88e6e5898d89a7f340882d9213efc349112e',
    previousValue: 'monthlyBudget: 1,000,000 UGX',
    newValue: 'monthlyBudget: 1,200,000 UGX',
    noteEn: 'Increased monthly budget ceiling for end of year buffer',
    noteFr: 'Augmentation du plafond mensuel pour la fin d’année',
  },
  {
    id: 'aud-103',
    action: 'SETTLEMENT_RECORDED',
    entityType: 'settlement',
    actorName: 'Mike Okello',
    actorRole: 'MEMBER',
    timestamp: '2026-11-12 18:40:19 UTC',
    idempotencyKey: 'idem_set_1120aa84',
    hashSignature: 'SHA-256: 4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
    previousValue: 'balanceOwed: 45,000 UGX',
    newValue: 'balanceOwed: 0 UGX (CLEARED)',
    noteEn: 'Recorded cash settlement for weekend barbecue',
    noteFr: 'Paiement en espèces enregistré pour le barbecue',
  },
  {
    id: 'aud-104',
    action: 'EXPENSE_CREATED',
    entityType: 'expense',
    actorName: 'Jane Doe',
    actorRole: 'MEMBER',
    timestamp: '2026-11-12 16:05:30 UTC',
    idempotencyKey: 'idem_exp_77fa2b10',
    hashSignature: 'SHA-256: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    previousValue: 'N/A (NEW)',
    newValue: 'amount: 80,000 UGX, category: FOOD',
    noteEn: 'Created new expense item with receipt attached',
    noteFr: 'Création d’une nouvelle dépense avec reçu joint',
  },
  {
    id: 'aud-105',
    action: 'MEMBER_JOINED',
    entityType: 'member',
    actorName: 'David Kintu',
    actorRole: 'MEMBER',
    timestamp: '2026-11-11 09:22:15 UTC',
    idempotencyKey: 'idem_mem_88402cc1',
    hashSignature: 'SHA-256: 1253e9373e781b7500266caa55150e08e210bc86f8f1e86a512754d9c79fa69b',
    previousValue: 'invitation: PENDING',
    newValue: 'membership: ACTIVE (Code: SHW-9821)',
    noteEn: 'Joined Family Pool via secure invitation token',
    noteFr: 'A rejoint la Caisse Famille via code d’invitation',
  },
];

export default function AuditLogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, openCurrencySelector } = useCurrency();

  const [filter, setFilter] = useState<EntityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('aud-101');
  const [isVerifying, setIsVerifying] = useState(false);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const filteredEvents = AUDIT_EVENTS.filter((item) => {
    // Entity Filter
    if (filter === 'expenses' && item.entityType !== 'expense') return false;
    if (filter === 'budgets' && item.entityType !== 'budget') return false;
    if (filter === 'settlements' && item.entityType !== 'settlement') return false;
    if (filter === 'members' && item.entityType !== 'member') return false;

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchActor = item.actorName.toLowerCase().includes(q);
      const matchAction = item.action.toLowerCase().includes(q);
      const matchIdem = item.idempotencyKey.toLowerCase().includes(q);
      const matchHash = item.hashSignature.toLowerCase().includes(q);
      if (!matchActor && !matchAction && !matchIdem && !matchHash) return false;
    }

    return true;
  });

  const handleVerifyIntegrity = () => {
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

    setTimeout(() => {
      setIsVerifying(false);
      RateLimiter.record('verify_audit_integrity', true);
      showToast(t.auditLogScreen.toastVerified);
    }, 1200);
  };

  const handleExportCsv = () => {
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
    showToast(t.auditLogScreen.toastExportCsv);
  };

  const handleExportPdf = () => {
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
    showToast(t.auditLogScreen.toastExportPdf);
  };

  const getActionBadgeStyle = (action: AuditEvent['action']) => {
    switch (action) {
      case 'EXPENSE_APPROVED':
        return { bg: '#E8F5E9', text: '#2E7D32' };
      case 'EXPENSE_CREATED':
        return { bg: '#E3F2FD', text: '#1565C0' };
      case 'BUDGET_MODIFIED':
        return { bg: '#FFF3E0', text: '#E65100' };
      case 'SETTLEMENT_RECORDED':
        return { bg: '#EDE7F6', text: '#5E35B1' };
      case 'MEMBER_JOINED':
        return { bg: '#E0F2F1', text: '#00695C' };
    }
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
          <View>
            <Text style={styles.headerTitle}>{t.auditLogScreen.title}</Text>
            <Text style={styles.headerSub}>{t.auditLogScreen.subtitle}</Text>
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
      >
        {/* ── Cryptographic Security Banner (Section 21 & 28) ── */}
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
            <Text style={styles.recordsCountText}>{t.auditLogScreen.recordsCount}</Text>
          </View>

          <Text style={styles.securityBannerTitle}>
            {lang === 'fr'
              ? 'Registre Immuable à Épreuve des Altérations'
              : 'Tamper-Proof Immutable Ledger'}
          </Text>
          <Text style={styles.securityBannerSub}>
            {lang === 'fr'
              ? 'Chaque approbation, règlement et modification budgétaire est scellé par empreinte SHA-256 et idempotence.'
              : 'Every financial event, expense vote, and budget override is cryptographically linked with strict idempotency keys.'}
          </Text>

          <Pressable
            style={[styles.verifyBtn, isVerifying && { opacity: 0.7 }]}
            onPress={handleVerifyIntegrity}
            disabled={isVerifying}
          >
            <Text style={styles.verifyBtnText}>
              {isVerifying ? 'Checking Chain...' : t.auditLogScreen.verifyIntegrityBtn}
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
              <Text style={styles.clearSearch}>Clear</Text>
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

        {/* ── Audit Events Listing ── */}
        <View style={styles.eventsList}>
          {filteredEvents.map((item) => {
            const isExpanded = expandedId === item.id;
            const badgeStyle = getActionBadgeStyle(item.action);
            const note = lang === 'fr' ? item.noteFr : item.noteEn;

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
                  <Text style={styles.eventTimestamp}>{item.timestamp}</Text>
                </View>

                {/* Actor & Action Description */}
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
                      <Text style={styles.actorName}>{item.actorName}</Text>
                      <View style={styles.roleBadge}>
                        <Text style={styles.roleBadgeText}>{item.actorRole}</Text>
                      </View>
                    </View>
                    <Text style={styles.noteText}>{note}</Text>
                  </View>
                  <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
                </View>

                {/* Expandable Changes & Security Cryptography */}
                {isExpanded && (
                  <View style={styles.expandedSection}>
                    <View style={styles.diffBox}>
                      <Text style={styles.diffTitle}>{t.auditLogScreen.changes}:</Text>
                      <View style={styles.diffRow}>
                        <Text style={styles.diffLabel}>{t.auditLogScreen.previousState}:</Text>
                        <Text style={styles.diffOld}>{item.previousValue}</Text>
                      </View>
                      <View style={styles.diffRow}>
                        <Text style={styles.diffLabel}>{t.auditLogScreen.newState}:</Text>
                        <Text style={styles.diffNew}>{item.newValue}</Text>
                      </View>
                    </View>

                    {/* Idempotency & Cryptographic Signature */}
                    <View style={styles.cryptoBox}>
                      <View style={styles.cryptoRow}>
                        <Text style={styles.cryptoLabel}>{t.auditLogScreen.idempotencyKey}:</Text>
                        <Text style={styles.cryptoValue}>{item.idempotencyKey}</Text>
                      </View>
                      <View style={styles.cryptoRow}>
                        <Text style={styles.cryptoLabel}>{t.auditLogScreen.hashSignature}:</Text>
                        <Text style={styles.cryptoValue} numberOfLines={1}>
                          {item.hashSignature}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* ── Export Actions (Section 21 & Section 28) ── */}
        <View style={styles.exportActionsRow}>
          <Pressable style={[styles.exportBtn, styles.exportBtnCsv]} onPress={handleExportCsv}>
            <Text style={styles.exportBtnCsvText}>{t.auditLogScreen.exportCsvBtn}</Text>
          </Pressable>

          <Pressable style={[styles.exportBtn, styles.exportBtnPdf]} onPress={handleExportPdf}>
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
