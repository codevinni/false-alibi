import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useGame } from '../context/GameContext';
import { audioService, VOLUME_STEP } from '../services/audio';
import { COLORS, FONTS, RADII } from '../theme';

interface VolumeRowProps {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

function clampVolume(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Math.min(1, Math.max(0, rounded));
}

function VolumeRow({ label, value, disabled, onChange }: VolumeRowProps) {
  const percent = Math.round(value * 100);

  const change = (delta: number) => {
    onChange(clampVolume(value + delta));
  };
  const playClick = () => audioService.playSoundEffect('button_click');

  return (
    <View style={[styles.rowBlock, disabled && styles.rowDisabled]}>
      <View style={styles.rowHeader}>
        <Text style={styles.rowLabel}>{label}</Text>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={styles.stepButton}
            onPressIn={playClick}
            onPress={() => change(-VOLUME_STEP)}
            disabled={disabled || value <= 0}
            accessibilityRole="button"
            accessibilityLabel={`Diminuir ${label}`}
          >
            <Text style={styles.stepText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.value}>{percent}%</Text>
          <TouchableOpacity
            style={styles.stepButton}
            onPressIn={playClick}
            onPress={() => change(VOLUME_STEP)}
            disabled={disabled || value >= 1}
            accessibilityRole="button"
            accessibilityLabel={`Aumentar ${label}`}
          >
            <Text style={styles.stepText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

export default function AudioSettingsPanel() {
  const { settings, updateSettings } = useGame();
  const { masterVolume, musicVolume, sfxVolume, muted } =
    settings.soundSettings;

  const updateSound = (partial: Partial<typeof settings.soundSettings>) => {
    updateSettings({
      soundSettings: {
        ...settings.soundSettings,
        ...partial,
      },
    }).catch(() => {});
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Áudio</Text>
        <TouchableOpacity
          style={[styles.muteButton, muted && styles.muteButtonActive]}
          onPress={() => {
            const nextMuted = !muted;
            updateSound({ muted: nextMuted });
            if (!nextMuted) {
              audioService.playSoundEffect('button_click');
            }
          }}
          accessibilityRole="switch"
          accessibilityState={{ checked: muted }}
        >
          <Text style={styles.muteText}>
            {muted ? 'Som desligado' : 'Som ligado'}
          </Text>
        </TouchableOpacity>
      </View>

      <VolumeRow
        label="Volume geral"
        value={masterVolume}
        disabled={muted}
        onChange={next => updateSound({ masterVolume: next })}
      />
      <VolumeRow
        label="Música"
        value={musicVolume}
        disabled={muted}
        onChange={next => updateSound({ musicVolume: next })}
      />
      <VolumeRow
        label="Efeitos"
        value={sfxVolume}
        disabled={muted}
        onChange={next => updateSound({ sfxVolume: next })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 15,
    color: COLORS.paper,
    letterSpacing: 0.6,
  },
  rowBlock: {
    gap: 6,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowDisabled: {
    opacity: 0.4,
  },
  rowLabel: {
    fontFamily: FONTS.body,
    fontSize: 13,
    color: COLORS.silver,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepButton: {
    width: 30,
    height: 26,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
  },
  stepText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 16,
    color: COLORS.white,
  },
  value: {
    width: 42,
    textAlign: 'center',
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: COLORS.white,
  },
  barTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.crimson,
  },
  muteButton: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceElevated,
  },
  muteButtonActive: {
    backgroundColor: COLORS.crimson,
  },
  muteText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    color: COLORS.white,
  },
});
