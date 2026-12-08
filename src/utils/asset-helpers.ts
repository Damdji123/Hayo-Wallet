import { ImageSourcePropType } from 'react-native';

export function getGroupImage(type?: string | null): ImageSourcePropType {
  const key = (type || '').toLowerCase();
  if (key.includes('family') || key.includes('famille') || key.includes('house') || key.includes('room')) {
    return require('@/assets/images/house.jpeg');
  }
  if (key.includes('trip') || key.includes('travel') || key.includes('voyage')) {
    return require('@/assets/images/trip.jpeg');
  }
  if (key.includes('couple') || key.includes('friend')) {
    return require('@/assets/images/friends circle.jpeg');
  }
  if (key.includes('project') || key.includes('work')) {
    return require('@/assets/images/salaire.jpeg');
  }
  return require('@/assets/images/group.jpeg');
}

export function getActivityImage(type: string, category?: string | null): ImageSourcePropType {
  const cat = (category || '').toLowerCase();
  if (type === 'contribution') {
    return require('@/assets/images/add revenu.jpeg');
  }
  if (type === 'settlement') {
    return require('@/assets/images/Reglement.jpeg');
  }
  if (type === 'member') {
    return require('@/assets/images/group.jpeg');
  }
  if (cat.includes('transport') || cat.includes('fuel') || cat.includes('car')) {
    return require('@/assets/images/transport.jpeg');
  }
  if (cat.includes('food') || cat.includes('grocer') || cat.includes('shop') || cat.includes('course')) {
    return require('@/assets/images/cart.jpeg');
  }
  if (cat.includes('rent') || cat.includes('hous') || cat.includes('loyer')) {
    return require('@/assets/images/house.jpeg');
  }
  if (cat.includes('travel') || cat.includes('trip') || cat.includes('voyage')) {
    return require('@/assets/images/trip.jpeg');
  }
  if (cat.includes('entertain') || cat.includes('loisir')) {
    return require('@/assets/images/friends circle.jpeg');
  }
  if (cat.includes('salary') || cat.includes('salaire')) {
    return require('@/assets/images/salaire.jpeg');
  }
  return require('@/assets/images/depense.png');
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

export function getCategoryImage(iconOrName?: string | null): ImageSourcePropType {
  const key = (iconOrName || '').toLowerCase();
  if (
    key.includes('cart.jpeg') ||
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
    return require('@/assets/images/cart.jpeg');
  }
  if (
    key.includes('house.jpeg') ||
    key.includes('rent') ||
    key.includes('hous') ||
    key.includes('loyer') ||
    key.includes('logement')
  ) {
    return require('@/assets/images/house.jpeg');
  }
  if (
    key.includes('transport.jpeg') ||
    key.includes('transport') ||
    key.includes('fuel') ||
    key.includes('carburant') ||
    key.includes('car')
  ) {
    return require('@/assets/images/transport.jpeg');
  }
  if (
    key.includes('trip.jpeg') ||
    key.includes('travel') ||
    key.includes('trip') ||
    key.includes('voyage') ||
    key.includes('séjour')
  ) {
    return require('@/assets/images/trip.jpeg');
  }
  if (
    key.includes('friends circle.jpeg') ||
    key.includes('entertain') ||
    key.includes('loisir') ||
    key.includes('sortie')
  ) {
    return require('@/assets/images/friends circle.jpeg');
  }
  if (key.includes('salaire.jpeg') || key.includes('salary') || key.includes('salaire')) {
    return require('@/assets/images/salaire.jpeg');
  }
  if (
    key.includes('add revenu.jpeg') ||
    key.includes('income') ||
    key.includes('revenu') ||
    key.includes('freelance')
  ) {
    return require('@/assets/images/add revenu.jpeg');
  }
  return require('@/assets/images/depense.png');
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
