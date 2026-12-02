import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSoundHandler } from '../services/audio';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';

export type DialogueSpeakerRole = 'detective' | 'suspect' | 'system';

interface DialogueBoxProps {
  speakerName: string;
  speakerRole: DialogueSpeakerRole;
  text: string;
  pageIndex?: number;
  totalPages?: number;
  actionLabel: string;
  onAction: () => void;
  actionDisabled?: boolean;
  isLoading?: boolean;
  isSpeaking?: boolean;
  onToggleSpeech?: () => void;
}

/**
 * Caixa de diálogo inferior estilo visual novel / dossiê noir.
 * Suporta textos curtos e longos com rolagem, identificação de quem fala,
 * controle de TTS e botão explícito de avanço.
 */
export default function DialogueBox({
  speakerName,
  speakerRole,
  text,
  pageIndex = 0,
  totalPages = 1,
  actionLabel,
  onAction,
  actionDisabled = false,
  isLoading = false,
  isSpeaking = false,
  onToggleSpeech,
}: DialogueBoxProps) {
  const withSound = useSoundHandler();
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    fadeAnim.setValue(0.35);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [text, speakerName, fadeAnim]);

  const accentColor =
    speakerRole === 'suspect'
      ? COLORS.crimson
      : speakerRole === 'detective'
        ? COLORS.paper
        : COLORS.ash;

  return (
    <View style={[styles.container, { borderTopColor: accentColor }]}>
      <View style={styles.headerRow}>
        <View style={styles.speakerGroup}>
          <View
            style={[styles.speakerDot, { backgroundColor: accentColor }]}
          />
          <Text
            style={[
              styles.speakerName,
              speakerRole === 'suspect' && styles.suspectSpeakerName,
            ]}
            numberOfLines={1}
          >
            {speakerName}
          </Text>

          {totalPages > 1 && !isLoading ? (
            <Text style={styles.pageCounter}>
              {pageIndex + 1}/{totalPages}
            </Text>
          ) : null}

          {onToggleSpeech && !isLoading ? (
            <TouchableOpacity
              style={[
                styles.speechChip,
                isSpeaking && styles.speechChipActive,
              ]}
              {...withSound(onToggleSpeech)}
              accessibilityRole="button"
              accessibilityLabel={
                isSpeaking ? 'Interromper leitura' : 'Ouvir fala novamente'
              }
            >
              <Text style={styles.speechChipText}>
                {isSpeaking ? '■ Falando' : '♪ Ouvir'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={[
            styles.advanceButton,
            speakerRole === 'suspect' && styles.advanceButtonPrimary,
            actionDisabled && styles.disabled,
          ]}
          {...withSound(onAction)}
          disabled={actionDisabled}
          accessibilityRole="button"
        >
          <Text style={styles.advanceButtonText}>{actionLabel}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bodyWrapper}>
        {isLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={COLORS.crimsonSoft} />
            <Text style={styles.loadingText}>{text}</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.textScroll}
            contentContainerStyle={styles.textScrollContent}
            showsVerticalScrollIndicator={true}
          >
            <Animated.Text style={[styles.dialogueText, { opacity: fadeAnim }]}>
              {text}
            </Animated.Text>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    minHeight: 112,
    maxHeight: 146,
    borderRadius: RADII.lg,
    borderTopWidth: 3,
    backgroundColor: 'rgba(12, 12, 13, 0.94)',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    gap: SPACING.xs + 2,
    ...SHADOWS.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  speakerGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexShrink: 1,
  },
  speakerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  speakerName: {
    fontFamily: FONTS.titleBold,
    fontSize: 13,
    letterSpacing: 1,
    color: COLORS.paper,
    flexShrink: 1,
  },
  suspectSpeakerName: {
    color: COLORS.crimsonSoft,
  },
  pageCounter: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    color: COLORS.ash,
  },
  speechChip: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  speechChipActive: {
    backgroundColor: COLORS.crimson,
  },
  speechChipText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    color: COLORS.white,
  },
  advanceButton: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  advanceButtonPrimary: {
    backgroundColor: COLORS.crimson,
  },
  advanceButtonText: {
    fontFamily: FONTS.titleBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: COLORS.white,
  },
  disabled: {
    opacity: 0.45,
  },
  bodyWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  textScroll: {
    flex: 1,
  },
  textScrollContent: {
    paddingVertical: 2,
  },
  dialogueText: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.white,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 6,
  },
  loadingText: {
    fontFamily: FONTS.bodyItalic,
    fontSize: 13,
    color: COLORS.silver,
  },
});
