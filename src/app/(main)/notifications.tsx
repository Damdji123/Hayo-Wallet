import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type NotificationCategory = 'all' | 'approvals' | 'budgets' | 'settlements';

interface NotificationItem {
  id: string;
  type: 'approval' | 'budget' | 'settlement' | 'invite' | 'contribution';
  category: 'approvals' | 'budgets' | 'settlements';
  titleEn: string;
  titleFr: string;
  messageEn: string;
  messageFr: string;
  timeAgo: string;
  isRead: boolean;
  actionType: 'review' | 'budget' | 'settle' | 'invite';
  metaAmount?: number;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    type: 'approval',
    category: 'approvals',
    titleEn: 'Expense Needs Your Approval',
    titleFr: 'Dépense en Attente de Votre Validation',
    messageEn: 'Jane Doe recorded 80,000 in Family Pool for Supermarket Groceries. Your share is 20,000.',
    messageFr: 'Jane Doe a saisi 80 000 dans Caisse Famille pour les Courses. Votre part est de 20 000.',
    timeAgo: '5m ago',
    isRead: false,
    actionType: 'review',
    metaAmount: 80000,
  },
  {
    id: 'n2',
    type: 'budget',
    category: 'budgets',
    titleEn: 'Budget Warning: 85% Utilized',
    titleFr: 'Alerte Budget : 85% Consommé',
    messageEn: 'Family Pool has spent 1,020,000 of the 1,200,000 monthly ceiling.',
    messageFr: 'Caisse Famille a dépensé 1 020 000 sur le plafond mensuel de 1 200 000.',
    timeAgo: '2h ago',
    isRead: false,
    actionType: 'budget',
    metaAmount: 1020000,
  },
  {
    id: 'n3',
    type: 'settlement',
    category: 'settlements',
    titleEn: 'Settlement Reminder',
    titleFr: 'Rappel de Règlement',
    messageEn: 'Mike owes you 45,000 for Weekend BBQ. You can settle up or log cash.',
    messageFr: 'Mike vous doit 45 000 pour le Barbecue. Vous pouvez régler ou enregistrer le paiement.',
    timeAgo: 'Yesterday',
    isRead: false,
    actionType: 'settle',
    metaAmount: 45000,
  },
  {
    id: 'n4',
    type: 'invite',
    category: 'settlements',
    titleEn: 'New Group Invitation',
    titleFr: 'Nouvelle Invitation de Groupe',
    messageEn: 'Sarah Nakato invited you to join "Kampala Apartment" wallet (Code: SHW-4029).',
    messageFr: 'Sarah Nakato vous a invité à rejoindre le portefeuille "Appartement" (Code: SHW-4029).',
    timeAgo: '2d ago',
    isRead: true,
    actionType: 'invite',
  },
];

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<NotificationCategory>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  // Quick Preferences Switches
  const [prefApprovals, setPrefApprovals] = useState(true);
  const [prefBudgets, setPrefBudgets] = useState(true);
  const [prefSettlements, setPrefSettlements] = useState(true);

  // Feedback Toast
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'all') return true;
    return n.category === activeTab;
  });

  const handleMarkAllRead = () => {
    const rateCheck = RateLimiter.check('mark_notifications_read');
    if (!rateCheck.allowed) {
      const lockedMsg = t.notificationsScreen.rateLimitLocked.replace(
        '{seconds}',
        String(rateCheck.waitSeconds)
      );
      showToast(lockedMsg);
      return;
    }
    RateLimiter.record('mark_notifications_read', true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast(t.notificationsScreen.toastMarkedAll);
  };

  const handleDismiss = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    showToast(t.notificationsScreen.toastDismissed);
  };

  const handleAction = (item: NotificationItem) => {
    // Mark as read
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
    );

    switch (item.actionType) {
      case 'review':
        router.push('/(main)/approvals' as any);
        break;
      case 'budget':
        router.push('/(main)/trends' as any);
        break;
      case 'settle':
        router.push('/(main)/settle-up' as any);
        break;
      case 'invite':
        showToast(lang === 'fr' ? 'Invitation acceptée !' : 'Invitation accepted!');
        break;
    }
  };

  const handleQuickApprove = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    showToast(t.notificationsScreen.toastApproved);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.notificationsScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerTitle}>{t.notificationsScreen.title}</Text>
            <Text style={styles.unreadCounter}>
              {t.notificationsScreen.unreadCount.replace('{count}', String(unreadCount))}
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

      {/* ── Subheader Actions & Segment Tabs ── */}
      <View style={styles.subHeader}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          <Pressable
            style={[styles.segmentTab, activeTab === 'all' && styles.segmentTabActive]}
            onPress={() => setActiveTab('all')}
          >
            <Text style={[styles.segmentLabel, activeTab === 'all' && styles.segmentLabelActive]}>
              {t.notificationsScreen.tabAll}
            </Text>
            {unreadCount > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeTab === 'approvals' && styles.segmentTabActive]}
            onPress={() => setActiveTab('approvals')}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'approvals' && styles.segmentLabelActive,
              ]}
            >
              {t.notificationsScreen.tabApprovals}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeTab === 'budgets' && styles.segmentTabActive]}
            onPress={() => setActiveTab('budgets')}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'budgets' && styles.segmentLabelActive,
              ]}
            >
              {t.notificationsScreen.tabBudgets}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeTab === 'settlements' && styles.segmentTabActive]}
            onPress={() => setActiveTab('settlements')}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'settlements' && styles.segmentLabelActive,
              ]}
            >
              {t.notificationsScreen.tabSettlements}
            </Text>
          </Pressable>
        </ScrollView>

        {unreadCount > 0 && (
          <Pressable style={styles.markReadBtn} onPress={handleMarkAllRead}>
            <Text style={styles.markReadText}>{t.notificationsScreen.markAllRead}</Text>
          </Pressable>
        )}
      </View>

      {/* ── Notifications Scroll ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {filteredNotifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image
              source={require('@/assets/images/Shared-Logo.jpeg')}
              style={{ width: 44, height: 44, borderRadius: Radius.full, marginBottom: 8 }}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>{t.notificationsScreen.emptyTitle}</Text>
            <Text style={styles.emptySub}>{t.notificationsScreen.emptySub}</Text>
          </View>
        ) : (
          filteredNotifications.map((item) => {
            const isUnread = !item.isRead;
            const title = lang === 'fr' ? item.titleFr : item.titleEn;
            const message = lang === 'fr' ? item.messageFr : item.messageEn;

            return (
              <View
                key={item.id}
                style={[
                  styles.notificationCard,
                  isUnread && styles.notificationCardUnread,
                  Shadows.sm,
                ]}
              >
                {/* Unread Indicator Bar */}
                {isUnread && <View style={styles.unreadBar} />}

                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View
                      style={[
                        styles.iconWrap,
                        item.type === 'approval' && { backgroundColor: '#EDE7F6' },
                        item.type === 'budget' && { backgroundColor: '#FFF3E0' },
                        item.type === 'settlement' && { backgroundColor: '#E8F5E9' },
                        item.type === 'invite' && { backgroundColor: '#E3F2FD' },
                      ]}
                    >
                      {item.type === 'approval' && (
                        <Image
                          source={require('@/assets/images/Reglement.jpeg')}
                          style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                          resizeMode="contain"
                        />
                      )}
                      {item.type === 'budget' && (
                        <Image
                          source={require('@/assets/images/depense.png')}
                          style={{ width: 20, height: 20 }}
                          resizeMode="contain"
                        />
                      )}
                      {item.type === 'settlement' && (
                        <Image
                          source={require('@/assets/images/salaire.jpeg')}
                          style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                          resizeMode="contain"
                        />
                      )}
                      {item.type === 'invite' && (
                        <Image
                          source={require('@/assets/images/invite.jpeg')}
                          style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                          resizeMode="contain"
                        />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, isUnread && styles.cardTitleBold]}>
                        {title}
                      </Text>
                      <Text style={styles.cardTime}>{item.timeAgo}</Text>
                    </View>
                  </View>

                  <Pressable
                    style={styles.dismissBtn}
                    onPress={() => handleDismiss(item.id)}
                    hitSlop={8}
                    accessibilityLabel={t.notificationsScreen.dismiss}
                  >
                    <Text style={styles.dismissText}>Dismiss</Text>
                  </Pressable>
                </View>

                {/* Message Text */}
                <Text style={styles.cardMessage}>{message}</Text>

                {/* Action CTAs */}
                <View style={styles.actionsRow}>
                  {item.actionType === 'review' && (
                    <>
                      <Pressable
                        style={styles.primaryActionBtn}
                        onPress={() => handleAction(item)}
                      >
                        <Text style={styles.primaryActionText}>
                          {t.notificationsScreen.reviewExpense}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.secondaryActionBtn}
                        onPress={() => handleQuickApprove(item.id)}
                      >
                        <Text style={styles.secondaryActionText}>
                          {t.notificationsScreen.quickApprove}
                        </Text>
                      </Pressable>
                    </>
                  )}

                  {item.actionType === 'budget' && (
                    <Pressable
                      style={styles.primaryActionBtn}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.notificationsScreen.viewBudget}
                      </Text>
                    </Pressable>
                  )}

                  {item.actionType === 'settle' && (
                    <Pressable
                      style={[styles.primaryActionBtn, { backgroundColor: Colors.SECONDARY }]}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.notificationsScreen.settleNow}
                      </Text>
                    </Pressable>
                  )}

                  {item.actionType === 'invite' && (
                    <Pressable
                      style={styles.primaryActionBtn}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.notificationsScreen.acceptInvite}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}

        {/* ── Notification Preferences Card (Section 27) ── */}
        <View style={[styles.preferencesCard, Shadows.sm]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xs }}>
            <Image
              source={require('@/assets/images/notification.jpg')}
              style={{ width: 18, height: 18, borderRadius: Radius.full, marginRight: 6 }}
              resizeMode="cover"
            />
            <Text style={styles.prefsTitle}>{t.profile.approvals}</Text>
          </View>
          <Text style={styles.prefsSub}>
            {lang === 'fr'
              ? 'Configurez vos alertes push pour les finances partagées'
              : 'Customize instant push alerts for shared financial activities'}
          </Text>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{t.approvals.title}</Text>
              <Text style={styles.prefDesc}>
                {lang === 'fr' ? 'Validation des dépenses' : 'Expense approval requests'}
              </Text>
            </View>
            <Switch
              value={prefApprovals}
              onValueChange={setPrefApprovals}
              thumbColor={prefApprovals ? Colors.PRIMARY : Colors.SURFACE_HIGH}
              trackColor={{ false: Colors.SURFACE_HIGH, true: Colors.PRIMARY_CONTAINER }}
            />
          </View>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{t.notificationsScreen.tabBudgets}</Text>
              <Text style={styles.prefDesc}>
                {lang === 'fr' ? 'Plafonds et alertes 85%' : 'Ceiling warning thresholds'}
              </Text>
            </View>
            <Switch
              value={prefBudgets}
              onValueChange={setPrefBudgets}
              thumbColor={prefBudgets ? Colors.PRIMARY : Colors.SURFACE_HIGH}
              trackColor={{ false: Colors.SURFACE_HIGH, true: Colors.PRIMARY_CONTAINER }}
            />
          </View>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{t.balances.title}</Text>
              <Text style={styles.prefDesc}>
                {lang === 'fr' ? 'Règlements et remboursements' : 'Settlement reminders and dues'}
              </Text>
            </View>
            <Switch
              value={prefSettlements}
              onValueChange={setPrefSettlements}
              thumbColor={prefSettlements ? Colors.PRIMARY : Colors.SURFACE_HIGH}
              trackColor={{ false: Colors.SURFACE_HIGH, true: Colors.PRIMARY_CONTAINER }}
            />
          </View>
        </View>
      </ScrollView>

      {/* ── Toast Feedback ── */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="home" />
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
  unreadCounter: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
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
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingVertical: 4,
  },
  segmentTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
  },
  segmentTabActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
  },
  segmentLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  segmentLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  tabBadge: {
    backgroundColor: Colors.PRIMARY,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    color: Colors.ON_PRIMARY,
    fontSize: 10,
    fontWeight: '800',
  },
  markReadBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  markReadText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  emptyCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.lg,
  },
  emptyTitle: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  notificationCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
    position: 'relative',
    overflow: 'hidden',
  },
  notificationCardUnread: {
    backgroundColor: '#F5F4FF',
    borderWidth: 1,
    borderColor: Colors.PRIMARY_CONTAINER,
  },
  unreadBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: Colors.PRIMARY,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flex: 1,
    alignItems: 'center',
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  cardTitleBold: {
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  cardTime: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 10,
  },
  dismissBtn: {
    padding: 4,
  },
  dismissText: {
    fontSize: 14,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cardMessage: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  primaryActionBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  primaryActionText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  secondaryActionText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  preferencesCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  prefsTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  prefsSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  prefLabel: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  prefDesc: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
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
