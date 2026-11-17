import { useColorScheme } from 'react-native';

// Brand colours from the web app (client/src/index.css): emerald on soft grey.
const light = {
  bg: '#eff1f3',
  card: '#ffffff',
  cardAlt: '#f6f8f9',
  text: '#1b1f21',
  textMuted: '#5f6a70',
  border: '#dde3e6',
  primary: '#006948',
  primaryAlt: '#00855d',
  primarySoft: '#d9f7ea',
  accent: '#68dba9',
  debit: '#c2410c',
  credit: '#00855d',
  danger: '#b91c1c',
  onPrimary: '#ffffff',
};

const dark: typeof light = {
  bg: '#0f1412',
  card: '#18201d',
  cardAlt: '#1f2925',
  text: '#eef3f1',
  textMuted: '#9aa8a2',
  border: '#2a3531',
  primary: '#68dba9',
  primaryAlt: '#85f8c4',
  primarySoft: '#173a2d',
  accent: '#006948',
  debit: '#fb923c',
  credit: '#68dba9',
  danger: '#f87171',
  onPrimary: '#06281b',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

// Distinct, colour-blind-friendly-ish category hues (same order as CATEGORIES).
export const CATEGORY_COLORS: Record<string, string> = {
  Dining: '#f97316',
  Groceries: '#22c55e',
  Shopping: '#ec4899',
  Transport: '#3b82f6',
  Fuel: '#a16207',
  Travel: '#06b6d4',
  Entertainment: '#a855f7',
  Subscriptions: '#8b5cf6',
  Software: '#6366f1',
  'Bills & Recharges': '#eab308',
  Utilities: '#0ea5e9',
  Healthcare: '#ef4444',
  Insurance: '#64748b',
  Investments: '#10b981',
  Education: '#f59e0b',
  'Rent & Housing': '#78716c',
  'Personal Care': '#f472b6',
  Transfers: '#94a3b8',
  Income: '#00855d',
  Other: '#9ca3af',
};

export const CATEGORY_ICONS: Record<string, string> = {
  Dining: 'restaurant-outline',
  Groceries: 'basket-outline',
  Shopping: 'bag-handle-outline',
  Transport: 'car-outline',
  Fuel: 'speedometer-outline',
  Travel: 'airplane-outline',
  Entertainment: 'film-outline',
  Subscriptions: 'repeat-outline',
  Software: 'code-slash-outline',
  'Bills & Recharges': 'phone-portrait-outline',
  Utilities: 'flash-outline',
  Healthcare: 'medkit-outline',
  Insurance: 'shield-checkmark-outline',
  Investments: 'trending-up-outline',
  Education: 'school-outline',
  'Rent & Housing': 'home-outline',
  'Personal Care': 'sparkles-outline',
  Transfers: 'swap-horizontal-outline',
  Income: 'arrow-down-circle-outline',
  Other: 'ellipsis-horizontal-circle-outline',
};
