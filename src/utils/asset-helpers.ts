import type { AppIconName } from '@/components/app-icon';

export function getGroupIconName(type?: string | null): AppIconName {
  const key = (type || '').toLowerCase();
  if (key.includes('family') || key.includes('famille') || key.includes('house') || key.includes('room')) {
    return 'home';
  }
  if (key.includes('trip') || key.includes('travel') || key.includes('voyage')) {
    return 'plane';
  }
  if (key.includes('couple') || key.includes('friend')) {
    return 'heart';
  }
  if (key.includes('project') || key.includes('work')) {
    return 'banknote';
  }
  return 'users';
}

export function getActivityIconName(type: string, category?: string | null): AppIconName {
  const cat = (category || '').toLowerCase();
  if (type === 'contribution') {
    return 'wallet-plus';
  }
  if (type === 'settlement') {
    return 'settlement';
  }
  if (type === 'member') {
    return 'users';
  }
  if (cat.includes('transport') || cat.includes('fuel') || cat.includes('car')) {
    return 'car';
  }
  if (cat.includes('food') || cat.includes('grocer') || cat.includes('shop') || cat.includes('course')) {
    return 'cart';
  }
  if (cat.includes('rent') || cat.includes('hous') || cat.includes('loyer')) {
    return 'home';
  }
  if (cat.includes('travel') || cat.includes('trip') || cat.includes('voyage')) {
    return 'plane';
  }
  if (cat.includes('entertain') || cat.includes('loisir')) {
    return 'heart';
  }
  if (cat.includes('salary') || cat.includes('salaire')) {
    return 'banknote';
  }
  return 'receipt';
}

export function formatRelativeDate(isoDate: string, lang: 'en' | 'fr'): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);

  if (diffMins < 1) return lang === 'fr' ? "À l'instant" : 'Just now';
  if (diffMins < 60) return lang === 'fr' ? `Il y a ${diffMins} min` : `${diffMins}m ago`;
  if (diffHours < 24 && date.getDate() === now.getDate()) {
    return lang === 'fr' ? `Aujourd'hui` : 'Today';
  }

  return date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getCategoryIconName(iconOrName?: string | null): AppIconName {
  const key = (iconOrName || '').toLowerCase();
  if (
    key.includes('cart') ||
    key.includes('food') ||
    key.includes('grocer') ||
    key.includes('dining') ||
    key.includes('repas') ||
    key.includes('shop') ||
    key.includes('achat') ||
    key.includes('course') ||
    key.includes('marché') ||
    key.includes('alimentation')
  ) {
    return 'cart';
  }
  if (
    key.includes('rent') ||
    key.includes('hous') ||
    key.includes('loyer') ||
    key.includes('logement')
  ) {
    return 'home';
  }
  if (
    key.includes('transport') ||
    key.includes('fuel') ||
    key.includes('carburant') ||
    key.includes('car')
  ) {
    return 'car';
  }
  if (
    key.includes('travel') ||
    key.includes('trip') ||
    key.includes('voyage') ||
    key.includes('séjour')
  ) {
    return 'plane';
  }
  if (
    key.includes('friend') ||
    key.includes('entertain') ||
    key.includes('loisir') ||
    key.includes('sortie')
  ) {
    return 'heart';
  }
  if (key.includes('salary') || key.includes('salaire')) {
    return 'banknote';
  }
  if (
    key.includes('income') ||
    key.includes('revenu') ||
    key.includes('freelance')
  ) {
    return 'wallet-plus';
  }
  return 'receipt';
}

export function getInitials(
  firstName?: string | null,
  lastName?: string | null,
  fallback = 'SW',
): string {
  const a = firstName?.trim().charAt(0) || '';
  const b = lastName?.trim().charAt(0) || '';
  const combined = (a + b).toUpperCase();
  return combined || fallback;
}
