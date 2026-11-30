import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AudioSettingsPanel from '../components/AudioSettingsPanel';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation } from '../navigation';
import { aiService } from '../services/ai';
import { audioService } from '../services/audio';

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

const playClick = () => audioService.playSoundEffect('button_click');

export default function SettingsScreen({
  navigation: navProp,
}: ScreenProps<'SettingsScreen'>) {
  const contextNav = useNavigation();
  const navigation = navProp ?? contextNav;
  const { settings, updateSettings } = useGame();

  const [slots, setSlots] = useState<ApiKeySlot[]>(() =>
    buildInitialSlots(settings.apiKeys),
  );
  const [savedMessage, setSavedMessage] = useState<string>('');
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
          error: result.error ?? 'Chave inválida.',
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
        soundSettings: audioService.getSettings(),
      });

      setSavedMessage(
        validKeys.length > 0
          ? `Configurações salvas (${validKeys.length} chave(s) válida(s)).`
          : 'Configurações salvas (nenhuma chave válida).',
      );
    } finally {
      setIsSaving(false);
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
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      <View style={styles.headerContainer}>
        <Text style={styles.title}>Configurações</Text>
      </View>

      <View style={styles.formContainer}>
        <Text style={styles.label}>Chaves de API</Text>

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
                placeholderTextColor="#888888"
                secureTextEntry={true}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={styles.confirmButton}
                onPressIn={playClick}
                onPress={() => handleConfirmKey(index)}
                disabled={slot.status === 'validating'}
                accessibilityRole="button"
                accessibilityLabel={`Confirmar chave ${index + 1}`}
              >
                <Text style={styles.confirmButtonText}>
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
          <Text style={styles.infoText}>
            Confirme cada chave ao lado do campo antes de salvar. Apenas chaves
            válidas serão persistidas.
          </Text>
        )}

        <View style={styles.divider} />
        <AudioSettingsPanel />

        <View style={styles.buttonsRow}>
          <TouchableOpacity
            style={styles.button}
            onPressIn={playClick}
            onPress={handleGoBack}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Voltar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.button}
            onPressIn={playClick}
            onPress={handleSaveSettings}
            disabled={isSaving}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>
              {isSaving ? 'Salvando...' : 'Salvar'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#121212',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
    padding: 24,
  },
  headerContainer: {
    marginBottom: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#F5F5F5',
  },
  formContainer: {
    width: '100%',
    maxWidth: 440,
    gap: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#E0E0E0',
  },
  keySlot: {
    gap: 4,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    backgroundColor: '#1E1E1E',
    fontSize: 15,
  },
  inputValid: {
    borderColor: '#4CAF50',
  },
  inputInvalid: {
    borderColor: '#EF5350',
  },
  inputValidating: {
    borderColor: '#FFB74D',
  },
  confirmButton: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 6,
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  statusText: {
    fontSize: 12,
    color: '#FFB74D',
  },
  statusValidText: {
    fontSize: 12,
    color: '#A5D6A7',
  },
  statusInvalidText: {
    fontSize: 12,
    color: '#EF9A9A',
  },
  infoText: {
    fontSize: 12,
    color: '#AAAAAA',
    textAlign: 'center',
  },
  feedbackText: {
    fontSize: 13,
    color: '#A5D6A7',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#333333',
    marginVertical: 4,
  },
  buttonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E1E',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
