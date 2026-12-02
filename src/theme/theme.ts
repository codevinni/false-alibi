import { StyleSheet } from 'react-native';

/**
 * Paleta oficial do Moodboard False Alibi + tokens semânticos.
 * Prioriza profundidade tonal (camadas escuras + acento vinho) em vez de bordas pesadas.
 */
export const COLORS = {
  // Paleta oficial do Moodboard
  crimson: '#811D2C',
  black: '#000000',
  obsidian: '#0C0C0D',
  charcoal: '#171719',
  graphite: '#515153',
  ash: '#8B8B8C',
  silver: '#C5C5C6',
  white: '#FFFFFF',

  // Apoio noir / status
  crimsonBright: '#B3202E',
  crimsonSoft: '#E06B73',
  crimsonTint: 'rgba(129, 29, 44, 0.22)',
  crimsonSubtle: 'rgba(129, 29, 44, 0.14)',
  paper: '#EDE7DC',
  success: '#4CAF50',
  successSoft: '#A5D6A7',
  warning: '#FFB74D',
  danger: '#EF5350',
  dangerSoft: '#EF9A9A',

  // Tokens semânticos (superfícies e divisores sutis sem excesso de bordas)
  background: '#0C0C0D',
  surface: '#171719',
  surfaceElevated: '#1F1F23',
  surfaceTranslucent: 'rgba(12, 12, 13, 0.86)',
  surfaceCard: 'rgba(23, 23, 25, 0.90)',
  surfaceGlass: 'rgba(12, 12, 13, 0.78)',
  overlay: 'rgba(0, 0, 0, 0.82)',
  divider: 'rgba(255, 255, 255, 0.08)',
  borderSubtle: 'rgba(255, 255, 255, 0.10)',
  border: '#515153',
  borderStrong: '#C5C5C6',
  textPrimary: '#FFFFFF',
  textSecondary: '#C5C5C6',
  textMuted: '#8B8B8C',
} as const;

/**
 * Nomes exatos das fontes TTF instaladas (compatíveis com Android e iOS).
 * Nota: não combine `fontWeight: 'bold'` com famílias que já são Bold.
 */
export const FONTS = {
  title: 'PlayfairDisplaySC-Regular',
  titleBold: 'PlayfairDisplaySC-Bold',
  body: 'CourierPrime-Regular',
  bodyBold: 'CourierPrime-Bold',
  bodyItalic: 'CourierPrime-Italic',
  stamp: 'SpecialElite-Regular',
  script: 'PinyonScript-Regular',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADII = {
  sm: 4,
  md: 8,
  lg: 12,
  pill: 999,
} as const;

export const SHADOWS = StyleSheet.create({
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 6,
  },
  subtle: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
});

export const TYPOGRAPHY = StyleSheet.create({
  screenTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 22,
    letterSpacing: 1,
    color: COLORS.white,
  },
  sectionTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 15,
    letterSpacing: 0.8,
    color: COLORS.paper,
  },
  body: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.silver,
  },
  bodyBold: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.white,
  },
  label: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    letterSpacing: 0.6,
    color: COLORS.ash,
  },
  stamp: {
    fontFamily: FONTS.stamp,
    fontSize: 11,
    letterSpacing: 1.2,
    color: COLORS.crimsonSoft,
  },
  script: {
    fontFamily: FONTS.script,
    fontSize: 22,
    color: COLORS.paper,
  },
  button: {
    fontFamily: FONTS.titleBold,
    fontSize: 14,
    letterSpacing: 0.8,
    color: COLORS.white,
  },
});

export const COMMON_STYLES = StyleSheet.create({
  panel: {
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surfaceTranslucent,
    ...SHADOWS.card,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.subtle,
  },
  primaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    backgroundColor: COLORS.crimson,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.subtle,
  },
  dangerButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.crimsonTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.42,
  },
});
