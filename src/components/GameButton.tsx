import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useSoundHandler } from '../services/audio';
import { SoundEffectType } from '../types/audio.services.types';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';

export type GameButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface GameButtonProps {
  label: string;
  onPress: () => void;
  variant?: GameButtonVariant;
  compact?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  soundEffect?: SoundEffectType;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/**
 * Botão padronizado do False Alibi (estética noir sem excesso de bordas).
 */
export default function GameButton({
  label,
  onPress,
  variant = 'secondary',
  compact = false,
  loading = false,
  loadingLabel,
  disabled = false,
  soundEffect = 'button_click',
  style,
  textStyle,
  accessibilityLabel,
}: GameButtonProps) {
  const withSound = useSoundHandler();
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        compact && styles.compact,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        variant === 'ghost' && styles.ghost,
        isDisabled && styles.disabled,
        style,
      ]}
      {...withSound(onPress, soundEffect)}
      disabled={isDisabled}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={COLORS.white} />
          {loadingLabel ? (
            <Text style={[styles.text, compact && styles.textCompact, textStyle]}>
              {loadingLabel}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text
          style={[
            styles.text,
            compact && styles.textCompact,
            variant === 'danger' && styles.dangerText,
            variant === 'ghost' && styles.ghostText,
            textStyle,
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: RADII.sm,
  },
  primary: {
    backgroundColor: COLORS.crimson,
    ...SHADOWS.subtle,
  },
  secondary: {
    backgroundColor: 'rgba(31, 31, 35, 0.92)',
    ...SHADOWS.subtle,
  },
  danger: {
    backgroundColor: COLORS.crimsonTint,
  },
  ghost: {
    backgroundColor: 'rgba(12, 12, 13, 0.55)',
  },
  disabled: {
    opacity: 0.42,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  text: {
    fontFamily: FONTS.titleBold,
    fontSize: 14,
    letterSpacing: 0.9,
    color: COLORS.white,
  },
  textCompact: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
  dangerText: {
    color: COLORS.crimsonSoft,
  },
  ghostText: {
    color: COLORS.paper,
  },
});
