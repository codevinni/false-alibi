import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AudioSettingsPanel from '../components/AudioSettingsPanel';
import GameButton from '../components/GameButton';
import ScreenBackground from '../components/ScreenBackground';
import ScreenHeader from '../components/ScreenHeader';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation } from '../navigation';
import { aiService } from '../services/ai';
import { audioService } from '../services/audio';
import { useStaticImage } from '../services/media';
import { voiceService } from '../services/voice';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';

const API_KEY_SLOTS = 3;

type KeyStatus = 'idle' | 'validating' | 'valid' | 'invalid';

interface ApiKeySlot {
  value: string;
  status: KeyStatus;
  error?: string;
}

function buildInitialSlots(apiKeys: string[]): ApiKeySlot[] {
  return Array.from({ length: API_KEY_SLOTS }, (_, index) => {
    const key = apiKeys[index]?.trim() ?? '';
    return {
      value: key,
      status: key ? 'valid' : 'idle',
    };
  });
}

function formatApiKeyError(rawError?: string): string {
  const normalized = (rawError ?? '').toLowerCase().trim();

  if (!normalized) {
    return 'Chave inválida.';
  }

  if (normalized.includes('vazia')) {
    return 'Chave vazia.';
  }

  if (normalized.includes('abort') || normalized.includes('timeout')) {
    return 'Tempo limite excedido ao validar a chave.';
  }

  if (normalized.includes('network') || normalized.includes('fetch')) {
    return 'Sem conexão para validar a chave.';
  }

  return 'Chave inválida.';
}

const playClick = () => audioService.playSoundEffect('button_click');

export default function SettingsScreen({
  navigation: navProp,
}: ScreenProps<'SettingsScreen'>) {
  const contextNav = useNavigation();
  const navigation = navProp ?? contextNav;
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useGame();
  const background = useStaticImage('home_background');

  const [slots, setSlots] = useState<ApiKeySlot[]>(() =>
    buildInitialSlots(settings.apiKeys),
  );
  const [savedMessage, setSavedMessage] = useState<string>('');
  const [permissionMessage, setPermissionMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const hasEditedRef = useRef(false);

  useEffect(() => {
    if (!hasEditedRef.current) {
      setSlots(buildInitialSlots(settings.apiKeys));
    }
  }, [settings.apiKeys]);

  const handleChangeKey = (index: number, text: string) => {
    hasEditedRef.current = true;
    setSavedMessage('');
    setSlots(prev =>
      prev.map((slot, i) =>
        i === index ? { value: text, status: 'idle', error: undefined } : slot,
      ),
    );
  };

  const handleConfirmKey = async (index: number) => {
    hasEditedRef.current = true;
    setSavedMessage('');

    const keySnapshot = slots[index].value;
    const trimmedKey = keySnapshot.trim();

    setSlots(prev =>
      prev.map((slot, i) =>
        i === index ? { ...slot, status: 'validating', error: undefined } : slot,
      ),
    );

    const result = await aiService.validateApiKey(trimmedKey);

    setSlots(prev =>
      prev.map((slot, i) => {
        if (i !== index || slot.value !== keySnapshot) {
          return slot;
        }

        if (result.valid) {
          return {
            value: trimmedKey,
            status: 'valid',
            error: result.hasQuota ? undefined : result.error,
          };
        }

        return {
          ...slot,
          status: 'invalid',
          error: formatApiKeyError(result.error),
        };
      }),
    );
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const validKeys = slots
        .filter(slot => slot.status === 'valid')
        .map(slot => slot.value.trim())
        .filter(Boolean);

      await updateSettings({
        apiKeys: validKeys,
      });

      setSavedMessage(
        validKeys.length > 0
          ? `Chaves salvas (${validKeys.length} válida(s)).`
          : 'Configurações salvas (nenhuma chave válida).',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestPermissions = async () => {
    try {
      const granted = await voiceService.requestPermissions();
      setPermissionMessage(
        granted
          ? 'Permissão de microfone concedida.'
          : 'Permissão de microfone negada.',
      );
    } catch {
      setPermissionMessage('Não foi possível verificar a permissão.');
    }
  };

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('HomeScreen');
    }
  };

  return (
    <ScreenBackground
      source={background}
      overlayOpacity={0.78}
      style={[
        styles.root,
        {
          paddingLeft: Math.max(SPACING.lg, insets.left),
          paddingRight: Math.max(SPACING.lg, insets.right),
          paddingTop: Math.max(SPACING.md, insets.top),
          paddingBottom: Math.max(SPACING.md, insets.bottom),
        },
      ]}
    >
      <View style={styles.panel}>
        <ScreenHeader
          title="Configurações"
          subtitle="ÁUDIO • API • PERMISSÕES"
          rightContent={
            <GameButton
              label="↩ Voltar"
              variant="ghost"
              compact={true}
              onPress={handleGoBack}
            />
          }
        />

        <View style={styles.headerDivider} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.columns}
          showsVerticalScrollIndicator={false}
        >
          {/* Coluna esquerda: Áudio e Permissões */}
          <View style={styles.column}>
            <View style={styles.sectionCard}>
              <AudioSettingsPanel />
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.permissionRow}>
                <View style={styles.permissionInfo}>
                  <Text style={styles.sectionTitle}>Permissões</Text>
                  <Text style={styles.helperText}>
                    Microfone para interrogatório por voz
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.actionPill}
                  onPressIn={playClick}
                  onPress={handleRequestPermissions}
                  accessibilityRole="button"
                >
                  <Text style={styles.actionPillText}>Verificar</Text>
                </TouchableOpacity>
              </View>
              {permissionMessage ? (
                <Text style={styles.feedbackNeutral}>{permissionMessage}</Text>
              ) : null}
            </View>
          </View>

          {/* Coluna direita: Chaves de API */}
          <View style={styles.column}>
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Chaves de API</Text>

              {slots.map((slot, index) => (
                <View key={index} style={styles.keySlot}>
                  <View style={styles.keyRow}>
                    <TextInput
                      style={[
                        styles.input,
                        slot.status === 'valid' && styles.inputValid,
                        slot.status === 'invalid' && styles.inputInvalid,
                        slot.status === 'validating' && styles.inputValidating,
                      ]}
                      value={slot.value}
                      onChangeText={text => handleChangeKey(index, text)}
                      placeholder={`Chave de API ${index + 1}`}
                      placeholderTextColor={COLORS.ash}
                      secureTextEntry={true}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TouchableOpacity
                      style={styles.actionPill}
                      onPressIn={playClick}
                      onPress={() => handleConfirmKey(index)}
                      disabled={slot.status === 'validating'}
                      accessibilityRole="button"
                      accessibilityLabel={`Confirmar chave ${index + 1}`}
                    >
                      <Text style={styles.actionPillText}>
                        {slot.status === 'validating' ? '...' : 'Confirmar'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {slot.status === 'validating' && (
                    <Text style={styles.statusText}>Validando...</Text>
                  )}
                  {slot.status === 'valid' && (
                    <Text style={styles.statusValidText}>
                      {slot.error ? 'Chave válida (sem quota)' : 'Chave válida'}
                    </Text>
                  )}
                  {slot.status === 'invalid' && (
                    <Text style={styles.statusInvalidText}>
                      {slot.error ?? 'Chave inválida'}
                    </Text>
                  )}
                </View>
              ))}

              {savedMessage ? (
                <Text style={styles.feedbackText}>{savedMessage}</Text>
              ) : (
                <Text style={styles.helperText}>
                  Confirme cada chave antes de salvar. O áudio é salvo
                  automaticamente.
                </Text>
              )}

              <GameButton
                label="Salvar chaves"
                variant="primary"
                compact={true}
                loading={isSaving}
                loadingLabel="Salvando..."
                onPress={handleSaveSettings}
                style={styles.saveButton}
              />
            </View>
          </View>
        </ScrollView>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  panel: {
    width: '100%',
    maxWidth: 760,
    maxHeight: '100%',
    borderRadius: RADII.lg,
    backgroundColor: 'rgba(12, 12, 13, 0.90)',
    padding: SPACING.lg,
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  headerDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
  },
  scroll: {
    flexGrow: 0,
  },
  columns: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  column: {
    flex: 1,
    gap: SPACING.md,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 15,
    letterSpacing: 0.6,
    color: COLORS.paper,
  },
  keySlot: {
    gap: 3,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  input: {
    flex: 1,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.graphite,
    borderRadius: RADII.sm,
    paddingVertical: 7,
    paddingHorizontal: 10,
    color: COLORS.white,
    backgroundColor: COLORS.obsidian,
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  inputValid: {
    borderBottomColor: COLORS.success,
  },
  inputInvalid: {
    borderBottomColor: COLORS.danger,
  },
  inputValidating: {
    borderBottomColor: COLORS.warning,
  },
  actionPill: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    color: COLORS.white,
  },
  statusText: {
    fontFamily: FONTS.body,
    fontSize: 11,
    color: COLORS.warning,
  },
  statusValidText: {
    fontFamily: FONTS.body,
    fontSize: 11,
    color: COLORS.successSoft,
  },
  statusInvalidText: {
    fontFamily: FONTS.body,
    fontSize: 11,
    color: COLORS.dangerSoft,
  },
  helperText: {
    fontFamily: FONTS.body,
    fontSize: 11,
    color: COLORS.ash,
    lineHeight: 16,
  },
  feedbackText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    color: COLORS.successSoft,
  },
  feedbackNeutral: {
    fontFamily: FONTS.body,
    fontSize: 11,
    color: COLORS.paper,
  },
  saveButton: {
    marginTop: 2,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  permissionInfo: {
    flex: 1,
    gap: 2,
  },
});
