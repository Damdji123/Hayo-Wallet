import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useLanguage } from '@/context/language-context';

export type MainNavTab = 'home' | 'groups' | 'activity' | 'profile' | 'none';

interface BottomNavProps {
  activeTab?: MainNavTab;
}

export function BottomNav({ activeTab = 'home' }: BottomNavProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();

  const bottomPadding = Math.max(insets.bottom, 10);
  const totalHeight = 60 + bottomPadding;

  const navigateTo = (route: string) => {
    router.push(route as any);
  };

  return (
    <View
      style={[
        styles.container,
        Shadows.lg,
        {
          height: totalHeight,
          paddingBottom: bottomPadding,
        },
      ]}
      accessibilityRole="tablist"
    >
      {/* ── Tab 1: Home ── */}
      <Pressable
        style={styles.tabBtn}
        onPress={() => navigateTo('/(main)/dashboard')}
        accessibilityRole="tab"
        accessibilityLabel={t.dashboard.tabHome}
        accessibilityState={{ selected: activeTab === 'home' }}
      >
        <Image
          source={require('@/assets/images/icons/tab-home.png')}
          style={[
            styles.tabIcon,
            { tintColor: activeTab === 'home' ? Colors.PRIMARY : Colors.OUTLINE },
          ]}
          resizeMode="contain"
        />
        <Text
          style={[
            styles.tabLabel,
            activeTab === 'home' && styles.tabLabelActive,
          ]}
        >
          {t.dashboard.tabHome}
        </Text>
      </Pressable>

      {/* ── Tab 2: Groups ── */}
      <Pressable
        style={styles.tabBtn}
        onPress={() => navigateTo('/(main)/groups')}
        accessibilityRole="tab"
        accessibilityLabel={t.dashboard.tabGroups}
        accessibilityState={{ selected: activeTab === 'groups' }}
      >
        <Image
          source={require('@/assets/images/icons/tab-groups.png')}
          style={[
            styles.tabIcon,
            { tintColor: activeTab === 'groups' ? Colors.PRIMARY : Colors.OUTLINE },
          ]}
          resizeMode="contain"
        />
        <Text
          style={[
            styles.tabLabel,
            activeTab === 'groups' && styles.tabLabelActive,
          ]}
        >
          {t.dashboard.tabGroups}
        </Text>
      </Pressable>

      {/* ── Center FAB (+) ── */}
      <View style={styles.fabWrap}>
        <Pressable
          style={[styles.fabBtn, Shadows.md]}
          onPress={() => navigateTo('/(main)/add-expense')}
          accessibilityRole="button"
          accessibilityLabel="Add new expense or transaction"
        >
          <Image
            source={require('@/assets/images/icons/tab-plus.png')}
            style={styles.fabIcon}
            resizeMode="contain"
          />
        </Pressable>
      </View>

      {/* ── Tab 4: Activity ── */}
      <Pressable
        style={styles.tabBtn}
        onPress={() => navigateTo('/(main)/activity')}
        accessibilityRole="tab"
        accessibilityLabel={t.dashboard.tabActivity}
        accessibilityState={{ selected: activeTab === 'activity' }}
      >
        <Image
          source={require('@/assets/images/icons/tab-activity.png')}
          style={[
            styles.tabIcon,
            { tintColor: activeTab === 'activity' ? Colors.PRIMARY : Colors.OUTLINE },
          ]}
          resizeMode="contain"
        />
        <Text
          style={[
            styles.tabLabel,
            activeTab === 'activity' && styles.tabLabelActive,
          ]}
        >
          {t.dashboard.tabActivity}
        </Text>
      </Pressable>

      {/* ── Tab 5: Profile ── */}
      <Pressable
        style={styles.tabBtn}
        onPress={() => navigateTo('/(main)/profile')}
        accessibilityRole="tab"
        accessibilityLabel={t.dashboard.tabProfile}
        accessibilityState={{ selected: activeTab === 'profile' }}
      >
        <Image
          source={require('@/assets/images/icons/tab-profile.png')}
          style={[
            styles.tabIcon,
            { tintColor: activeTab === 'profile' ? Colors.PRIMARY : Colors.OUTLINE },
          ]}
          resizeMode="contain"
        />
        <Text
          style={[
            styles.tabLabel,
            activeTab === 'profile' && styles.tabLabelActive,
          ]}
        >
          {t.dashboard.tabProfile}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.SURFACE_LOWEST,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
    zIndex: 999,
    elevation: 16,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
    gap: 3,
  },
  tabIcon: {
    width: 22,
    height: 22,
  },
  tabLabel: {
    ...Typography.labelSm,
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  tabLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  fabWrap: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabBtn: {
    position: 'absolute',
    top: -24,
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Colors.SURFACE_LOWEST,
  },
  fabIcon: {
    width: 24,
    height: 24,
  },
});
