import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, FONTS, SPACING } from '../theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  rightContent?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Cabeçalho padronizado com marcação lateral vinho e tipografia do moodboard.
 */
export default function ScreenHeader({
  title,
  subtitle,
  rightContent,
  style,
}: ScreenHeaderProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.titleBlock}>
        <View style={styles.accentBar} />
        <View style={styles.titleTextGroup}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {rightContent ? <View style={styles.right}>{rightContent}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexShrink: 1,
  },
  accentBar: {
    width: 3,
    height: 24,
    borderRadius: 2,
    backgroundColor: COLORS.crimson,
  },
  titleTextGroup: {
    flexShrink: 1,
  },
  title: {
    fontFamily: FONTS.titleBold,
    fontSize: 20,
    letterSpacing: 1,
    color: COLORS.white,
    textShadowColor: COLORS.black,
    textShadowRadius: 6,
  },
  subtitle: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    letterSpacing: 1,
    color: COLORS.ash,
    marginTop: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
});
