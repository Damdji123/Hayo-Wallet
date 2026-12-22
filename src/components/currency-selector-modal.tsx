import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { CurrencyInfo, useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { AppIcon } from '@/components/app-icon';

const QUICK_CURRENCIES = ['UGX', 'XOF', 'USD', 'EUR', 'GBP', 'KES', 'TZS', 'RWF', 'NGN', 'GHS', 'ZAR', 'CAD'];

export function CurrencySelectorModal() {
  const insets = useSafeAreaInsets();
  const { lang } = useLanguage();
  const { currency, setCurrencyCode, allCurrencies, isSelectorOpen, closeCurrencySelector } = useCurrency();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCurrencies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allCurrencies;
    return allCurrencies.filter((c) => {
      const matchCode = c.code.toLowerCase().includes(q);
      const matchName = c.name.toLowerCase().includes(q);
      const matchCountry = c.countries.some((cnt) => cnt.toLowerCase().includes(q));
      return matchCode || matchName || matchCountry;
    });
  }, [allCurrencies, searchQuery]);

  const handleSelect = (code: string) => {
    setCurrencyCode(code);
    setSearchQuery('');
    closeCurrencySelector();
  };

  const renderCurrencyItem = ({ item }: { item: CurrencyInfo }) => {
    const isSelected = item.code === currency.code;
    return (
      <Pressable
        style={[styles.itemRow, isSelected && styles.itemRowSelected]}
        onPress={() => handleSelect(item.code)}
      >
        <View style={styles.itemLeft}>
          <View style={styles.flagBadge}>
            <Text style={styles.flagIcon}>{item.flag || item.code.slice(0, 2)}</Text>
          </View>
          <View style={styles.itemTextWrap}>
            <View style={styles.codeRow}>
              <Text style={styles.codeText}>{item.code}</Text>
              <View style={styles.symbolPill}>
                <Text style={styles.symbolText}>{item.symbol}</Text>
              </View>
              {item.digits === 0 && (
                <View style={styles.zeroDecPill}>
                  <Text style={styles.zeroDecText}>0 dec</Text>
                </View>
              )}
            </View>
            <Text style={styles.nameText} numberOfLines={1}>
              {item.name}
            </Text>
          </View>
        </View>

        {isSelected && (
          <View style={styles.checkBadge}>
            <Text style={styles.checkText}>●</Text>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <Modal
      visible={isSelectorOpen}
      animationType="slide"
      transparent
      onRequestClose={closeCurrencySelector}
    >
      <View style={styles.overlay}>
        <View style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>
                {lang === 'fr' ? 'Changer de Devise' : 'Change Currency'}
              </Text>
              <Text style={styles.subtitle}>
                {lang === 'fr'
                  ? `${allCurrencies.length} devises mondiales disponibles (ISO 4217)`
                  : `${allCurrencies.length} world currencies available (ISO 4217)`}
              </Text>
            </View>
            <Pressable
              style={styles.closeBtn}
              onPress={closeCurrencySelector}
              accessibilityLabel="Close"
            >
              <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>

          {/* Search Box */}
          <View style={styles.searchBox}>
            <AppIcon name="search" size={16} color={Colors.ON_SURFACE_VARIANT} />
            <TextInput
              style={styles.searchInput}
              placeholder={lang === 'fr' ? 'Rechercher par code, nom ou pays...' : 'Search by code, name, or country...'}
              placeholderTextColor={Colors.OUTLINE}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
          </View>

          {/* Quick Filter Chips */}
          <View style={styles.quickChipsWrap}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={QUICK_CURRENCIES}
              keyExtractor={(item) => item}
              contentContainerStyle={styles.quickChipsContent}
              renderItem={({ item }) => {
                const isSelected = item === currency.code;
                return (
                  <Pressable
                    style={[styles.chipBtn, isSelected && styles.chipBtnActive]}
                    onPress={() => handleSelect(item)}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>

          {/* Currencies List */}
          <FlatList
            data={filteredCurrencies}
            keyExtractor={(item) => item.code}
            renderItem={renderCurrencyItem}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            maxToRenderPerBatch={25}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 28, 48, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    maxHeight: '85%',
    backgroundColor: Colors.SURFACE_LOWEST,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    ...Shadows.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
  },
  subtitle: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 48,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
  },
  quickChipsWrap: {
    marginBottom: Spacing.md,
  },
  quickChipsContent: {
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.full,
  },
  chipBtnActive: {
    backgroundColor: Colors.PRIMARY,
  },
  chipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  listContent: {
    paddingBottom: Spacing.xl,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_LOW,
    borderRadius: Radius.DEFAULT,
  },
  itemRowSelected: {
    backgroundColor: Colors.PRIMARY_FIXED + '40',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  flagBadge: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagIcon: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.PRIMARY,
    letterSpacing: 0.4,
  },
  itemTextWrap: {
    flex: 1,
    gap: 2,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  codeText: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  symbolPill: {
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  symbolText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  zeroDecPill: {
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  zeroDecText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.SECONDARY,
    fontWeight: '600',
  },
  nameText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  checkBadge: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    color: Colors.ON_PRIMARY,
    fontSize: 14,
    fontWeight: '700',
  },
});
