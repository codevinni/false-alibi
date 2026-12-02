import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DialogueBox from '../components/DialogueBox';
import GameButton from '../components/GameButton';
import ScreenBackground from '../components/ScreenBackground';
import SuspectAvatar from '../components/SuspectAvatar';
import TokenCounter from '../components/TokenCounter';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation, useRoute } from '../navigation';
import { audioService, useSoundHandler } from '../services/audio';
import { useStaticImage, useSuspectAvatar } from '../services/media';
import { useDialogueSpeech, voiceService } from '../services/voice';
import { COLORS, COMMON_STYLES, FONTS, RADII, SHADOWS, SPACING } from '../theme';
import { VoiceProfile } from '../types/voice.services.types';
import { paginateDialogue } from '../utils/dialoguePagination';

type DialoguePhase =
  | 'input'
  | 'detective_turn'
  | 'waiting_reply'
  | 'suspect_turn'
  | 'error';

type Notice = { text: string; isError: boolean } | null;

/**
 * Converte erros técnicos da camada  em mensagens imersivas.
 */
function formatInterrogationError(error: unknown, suspectName: string): string {
  const raw = (error instanceof Error ? error.message : String(error ?? ''))
    .toLowerCase()
    .trim();

  if (
    raw.includes('nenhuma chave') ||
    raw.includes('api key') ||
    raw.includes('api_key')
  ) {
    return 'A linha de comunicação da delegacia não está configurada. Verifique suas chaves nas Configurações antes de continuar o interrogatório.';
  }

  if (raw.includes('sem tokens') || raw.includes('sanidade')) {
    return 'Sua sanidade se esgotou. Você não consegue mais conduzir o interrogatório.';
  }

  if (
    raw.includes('tempo limite') ||
    raw.includes('timeout') ||
    raw.includes('abort')
  ) {
    return `${suspectName} hesitou por tempo demais e desconversou. Tente fazer a pergunta novamente.`;
  }

  if (
    raw.includes('vazia') ||
    raw.includes('json') ||
    raw.includes('unexpected token') ||
    raw.includes('syntax')
  ) {
    return `${suspectName} murmurou algo incompreensível e evitou responder. Tente perguntar de outra forma.`;
  }

  if (
    raw.includes('network') ||
    raw.includes('fetch') ||
    raw.includes('http') ||
    raw.includes('quota') ||
    raw.includes('429') ||
    raw.includes('falha ao chamar') ||
    raw.includes('gemini')
  ) {
    return `Houve uma interferência na sala de interrogatório e o depoimento de ${suspectName} se perdeu. Verifique sua conexão ou as chaves nas Configurações e tente novamente.`;
  }

  return `${suspectName} se fechou em silêncio e não respondeu à sua pergunta. Tente novamente em instantes.`;
}

export default function InterrogationScreen({
  navigation: navProp,
  route: routeProp,
}: ScreenProps<'InterrogationScreen'>) {
  const contextNav = useNavigation();
  const contextRoute = useRoute<'InterrogationScreen'>();
  const navigation = navProp ?? contextNav;
  const route = routeProp ?? contextRoute;
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const withSound = useSoundHandler();

  const {
    crimeCase,
    status: gameStatus,
    availableTokens = 0,
    askSuspect,
  } = useGame();

  const targetSuspectId =
    route?.params?.suspectId ?? route?.params?.suspect?.id;
  const suspect = crimeCase?.suspects.find(s => s.id === targetSuspectId);
  const suspectId = suspect?.id;

  const outOfTokens = availableTokens <= 0;
  const avatar = useSuspectAvatar(suspect, crimeCase);
  const detectiveImage = useStaticImage('detective');
  const background = useStaticImage('interrogation_room');

  const dialogueSpeech = useDialogueSpeech();
  const {
    isSpeaking,
    speak: speakDialogue,
    stop: stopDialogueSpeech,
  } = dialogueSpeech;

  // Estado transitório da apresentação do diálogo (não duplica o histórico persistido)
  const [phase, setPhase] = useState<DialoguePhase>('input');
  const [questionInput, setQuestionInput] = useState<string>('');
  const [questionPages, setQuestionPages] = useState<string[]>([]);
  const [answerPages, setAnswerPages] = useState<string[]>([]);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Controle de sessão assíncrona para respostas demoradas / troca de suspeito
  const requestSessionRef = useRef<number>(0);
  const isRequestInFlightRef = useRef<boolean>(false);
  const pendingReplyRef = useRef<string[] | null>(null);
  const pendingErrorRef = useRef<string | null>(null);
  const lastSubmittedQuestionRef = useRef<string>('');
  const phaseRef = useRef<DialoguePhase>(phase);
  phaseRef.current = phase;

  const musicPausedForSttRef = useRef<boolean>(false);

  const pauseMusicForStt = useCallback(() => {
    if (audioService.getSettings().muted || musicPausedForSttRef.current) {
      return;
    }
    audioService.pauseBackgroundMusic();
    musicPausedForSttRef.current = true;
  }, []);

  const resumeMusicAfterStt = useCallback(() => {
    if (!musicPausedForSttRef.current) {
      return;
    }
    musicPausedForSttRef.current = false;
    audioService.resumeBackgroundMusic();
  }, []);

  // Animação sutil de foco/sobreposição: 0 = Detetive ativo, 1 = Suspeito ativo
  const isSuspectFocused =
    phase === 'suspect_turn' || phase === 'waiting_reply';
  const focusAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isSuspectFocused ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [isSuspectFocused, focusAnim]);

  const suspectScale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.93, 1.05],
  });
  const suspectTranslateY = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [6, -6],
  });
  const suspectOpacity = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  const detectiveScale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.05, 0.93],
  });
  const detectiveTranslateY = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-6, 6],
  });
  const detectiveOpacity = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.55],
  });

  // Reserva uma voz distinta para cada suspeito do caso real
  const caseSuspects = crimeCase?.suspects;
  useEffect(() => {
    if (!caseSuspects || caseSuspects.length === 0) {
      return;
    }
    voiceService.prepareVoices(caseSuspects).catch(() => {});
  }, [caseSuspects]);

  // Encerra áudio e limpa estado transitório ao trocar de suspeito ou desmontar
  useEffect(() => {
    requestSessionRef.current += 1;
    isRequestInFlightRef.current = false;
    pendingReplyRef.current = null;
    pendingErrorRef.current = null;
    stopDialogueSpeech();
    voiceService.stopListening().catch(() => {});
    resumeMusicAfterStt();
    setPhase('input');
    setQuestionPages([]);
    setAnswerPages([]);
    setPageIndex(0);
    setNotice(null);
    setErrorMessage('');
    setIsRecording(false);
  }, [suspectId, stopDialogueSpeech, resumeMusicAfterStt]);

  useEffect(() => {
    return () => {
      requestSessionRef.current += 1;
      isRequestInFlightRef.current = false;
      stopDialogueSpeech();
      voiceService.stopListening().catch(() => {});
      resumeMusicAfterStt();
    };
  }, [stopDialogueSpeech, resumeMusicAfterStt]);

  const suspectVoiceProfile = useMemo<VoiceProfile | null>(() => {
    if (!suspect) {
      return null;
    }
    return {
      id: suspect.id,
      gender: suspect.gender,
      personality: suspect.personality,
      age: suspect.age,
    };
  }, [suspect]);

  // Texto e perfil vocal atualmente exibidos na caixa de diálogo
  const activeDialogueText = useMemo(() => {
    if (phase === 'detective_turn') {
      return questionPages[pageIndex] ?? '';
    }
    if (phase === 'suspect_turn') {
      return answerPages[pageIndex] ?? '';
    }
    return '';
  }, [phase, questionPages, answerPages, pageIndex]);

  const activeVoiceProfile = useMemo<VoiceProfile | null>(() => {
    if (phase === 'suspect_turn') {
      return suspectVoiceProfile;
    }
    return null;
  }, [phase, suspectVoiceProfile]);

  // Sincronização automática do TTS apenas para a fala do suspeito (sem auto-avanço)
  useEffect(() => {
    if (
      phase !== 'suspect_turn' ||
      !activeDialogueText ||
      !activeVoiceProfile
    ) {
      return;
    }

    speakDialogue(activeDialogueText, activeVoiceProfile);
  }, [phase, pageIndex, activeDialogueText, activeVoiceProfile, speakDialogue]);

  // Fluxo único para envio de perguntas (texto digitado ou voz confirmada)
  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (
      !suspect ||
      !trimmed ||
      outOfTokens ||
      isRecording ||
      isRequestInFlightRef.current
    ) {
      return;
    }

    stopDialogueSpeech();

    const qPages = paginateDialogue(trimmed);
    if (qPages.length === 0) {
      return;
    }

    const sessionId = ++requestSessionRef.current;
    isRequestInFlightRef.current = true;
    pendingReplyRef.current = null;
    pendingErrorRef.current = null;
    lastSubmittedQuestionRef.current = trimmed;

    setNotice(null);
    setErrorMessage('');
    setQuestionInput('');
    setQuestionPages(qPages);
    setAnswerPages([]);
    setPageIndex(0);
    // Primeiro exibe a fala do Detetive; resposta do suspeito virá no turno seguinte
    setPhase('detective_turn');

    try {
      const reply = (await askSuspect(suspect.id, trimmed)).trim();
      if (requestSessionRef.current !== sessionId) {
        return;
      }

      const rPages = paginateDialogue(reply);
      if (rPages.length === 0) {
        const emptyMsg = 'O suspeito permaneceu em silêncio.';
        pendingErrorRef.current = emptyMsg;
        if (phaseRef.current === 'waiting_reply') {
          setErrorMessage(emptyMsg);
          setPhase('error');
        }
        return;
      }

      pendingReplyRef.current = rPages;

      if (phaseRef.current === 'waiting_reply') {
        setAnswerPages(rPages);
        setPageIndex(0);
        setPhase('suspect_turn');
      }
    } catch (error) {
      if (requestSessionRef.current !== sessionId) {
        return;
      }
      const errText = formatInterrogationError(error, suspect.name);
      pendingErrorRef.current = errText;
      if (phaseRef.current === 'waiting_reply') {
        setQuestionInput(lastSubmittedQuestionRef.current);
        setErrorMessage(errText);
        setPhase('error');
      }
    } finally {
      if (requestSessionRef.current === sessionId) {
        isRequestInFlightRef.current = false;
      }
    }
  };

  const handleSendText = () => {
    submitQuestion(questionInput);
  };

  const handleClearInput = () => {
    setQuestionInput('');
    setNotice(null);
  };

  // Opção de áudio (STT): transcreve e exibe no campo para o jogador confirmar/enviar
  const handleRecordVoice = async () => {
    if (isRecording) {
      await voiceService.stopListening();
      return;
    }
    if (outOfTokens || phase !== 'input' || isRequestInFlightRef.current) {
      return;
    }

    stopDialogueSpeech();
    setNotice(null);
    setIsRecording(true);
    pauseMusicForStt();

    try {
      const text = (await voiceService.listen()).trim();
      if (!text) {
        setNotice({
          text: 'Não consegui ouvir, tente de novo.',
          isError: false,
        });
        return;
      }

      setQuestionInput(text);
      setNotice({
        text: 'Pergunta transcrita. Confira o texto e toque em "Enviar".',
        isError: false,
      });
    } catch {
      setNotice({
        text: 'Não foi possível captar sua voz. Tente novamente ou digite a pergunta.',
        isError: true,
      });
    } finally {
      resumeMusicAfterStt();
      setIsRecording(false);
    }
  };

  // Avanço manual da caixa de diálogo: SEMPRE interrompe o TTS imediatamente
  const handleAdvanceDialogue = () => {
    stopDialogueSpeech();

    if (phase === 'detective_turn') {
      if (pageIndex < questionPages.length - 1) {
        setPageIndex(prev => prev + 1);
        return;
      }

      if (pendingErrorRef.current) {
        setQuestionInput(lastSubmittedQuestionRef.current);
        setErrorMessage(pendingErrorRef.current);
        setPhase('error');
        return;
      }

      if (pendingReplyRef.current && pendingReplyRef.current.length > 0) {
        setAnswerPages(pendingReplyRef.current);
        setPageIndex(0);
        setPhase('suspect_turn');
        return;
      }

      if (isRequestInFlightRef.current) {
        setPhase('waiting_reply');
        return;
      }

      setPhase('input');
      return;
    }

    if (phase === 'suspect_turn') {
      if (pageIndex < answerPages.length - 1) {
        setPageIndex(prev => prev + 1);
        return;
      }

      if (gameStatus === 'derrota' && outOfTokens) {
        navigation.navigate('ResultScreen');
        return;
      }

      setAnswerPages([]);
      setQuestionPages([]);
      setPageIndex(0);
      setPhase('input');
      return;
    }

    if (phase === 'error') {
      setErrorMessage('');
      setPhase('input');
    }
  };

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      stopDialogueSpeech();
      return;
    }
    if (activeDialogueText && activeVoiceProfile) {
      speakDialogue(activeDialogueText, activeVoiceProfile);
    }
  };

  const handleGoBack = () => {
    requestSessionRef.current += 1;
    isRequestInFlightRef.current = false;
    stopDialogueSpeech();
    voiceService.stopListening().catch(() => {});
    resumeMusicAfterStt();
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('SuspectsScreen');
    }
  };

  const handleOpenHistory = () => {
    if (!suspect) {
      return;
    }
    stopDialogueSpeech();
    voiceService.stopListening().catch(() => {});
    resumeMusicAfterStt();
    navigation.navigate('HistoryScreen', { suspectId: suspect.id });
  };

  const handleGoToResult = () => {
    stopDialogueSpeech();
    voiceService.stopListening().catch(() => {});
    resumeMusicAfterStt();
    navigation.navigate('ResultScreen');
  };

  if (!crimeCase || !suspect) {
    return (
      <ScreenBackground
        source={background}
        overlayOpacity={0.7}
        style={styles.emptyContainer}
      >
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Interrogatório indisponível</Text>
          <Text style={styles.statusText}>
            Não foi possível localizar o suspeito no caso atual.
          </Text>
          <GameButton
            label="↩ Voltar"
            variant="secondary"
            compact={true}
            onPress={handleGoBack}
          />
        </View>
      </ScreenBackground>
    );
  }

  const characterSize = Math.round(
    Math.min(182, Math.max(112, screenHeight * 0.46)),
  );
  const persistedCount = suspect.interrogationHistory?.messages?.length ?? 0;

  let inputStatusText =
    'Digite sua pergunta ou toque em "🎙 Falar" para usar o microfone.';
  if (isRecording) {
    inputStatusText = 'Ouvindo você... fale agora';
  } else if (notice) {
    inputStatusText = notice.text;
  } else if (outOfTokens) {
    inputStatusText =
      'Sua sanidade acabou: não é possível fazer novas perguntas.';
  }

  const sendDisabled =
    isRecording ||
    outOfTokens ||
    isRequestInFlightRef.current ||
    questionInput.trim().length === 0;
  const micDisabled =
    (outOfTokens && !isRecording) || isRequestInFlightRef.current;

  const isLastSuspectPage = pageIndex >= answerPages.length - 1;
  const suspectActionLabel = !isLastSuspectPage
    ? 'Avançar ›'
    : gameStatus === 'derrota' && outOfTokens
      ? 'Ver resultado ›'
      : 'Perguntar mais ›';

  return (
    <ScreenBackground
      source={background}
      overlayOpacity={0.22}
      style={[
        styles.container,
        {
          paddingLeft: Math.max(SPACING.lg, insets.left),
          paddingRight: Math.max(SPACING.lg, insets.right),
          paddingTop: Math.max(SPACING.sm, insets.top),
          paddingBottom: Math.max(SPACING.sm, insets.bottom),
        },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardWrapper}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Barra superior: limitador de tokens à esquerda, histórico e voltar à direita */}
        <View style={styles.topBar}>
          <TokenCounter />

          <View style={styles.topActions}>
            {persistedCount > 0 ? (
              <GameButton
                label="Histórico"
                variant="ghost"
                compact={true}
                onPress={handleOpenHistory}
              />
            ) : null}
            <GameButton
              label="↩ Voltar"
              variant="ghost"
              compact={true}
              onPress={handleGoBack}
            />
          </View>
        </View>

        {/* Palco dos personagens: Suspeito à esquerda, Detetive à direita */}
        <View style={styles.stage} pointerEvents="none">
          <Animated.View
            style={[
              styles.characterSlot,
              isSuspectFocused ? styles.characterFront : styles.characterBack,
              {
                opacity: suspectOpacity,
                transform: [
                  { translateY: suspectTranslateY },
                  { scale: suspectScale },
                ],
              },
            ]}
          >
            <SuspectAvatar
              source={avatar}
              name={suspect.name}
              size={characterSize}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.characterSlot,
              !isSuspectFocused ? styles.characterFront : styles.characterBack,
              {
                opacity: detectiveOpacity,
                transform: [
                  { translateY: detectiveTranslateY },
                  { scale: detectiveScale },
                ],
              },
            ]}
          >
            <Image
              source={detectiveImage}
              resizeMode="contain"
              style={{ width: characterSize, height: characterSize }}
              accessible={true}
              accessibilityLabel="Detetive investigador"
            />
          </Animated.View>
        </View>

        {/* Área inferior: Caixa de entrada de pergunta ou Caixa de diálogo em turnos */}
        <View style={styles.dialogueDock}>
          {phase === 'input' ? (
            <View style={styles.inputBox}>
              <View style={styles.inputHeader}>
                <View style={styles.speakerGroup}>
                  <View style={styles.detectiveDot} />
                  <Text style={styles.speakerName}>DETETIVE</Text>
                  <Text style={styles.targetHint}>
                    → {suspect.name}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.statusText,
                    (notice?.isError || outOfTokens) && styles.statusTextError,
                  ]}
                  numberOfLines={1}
                >
                  {inputStatusText}
                </Text>
              </View>

              {gameStatus === 'derrota' && outOfTokens ? (
                <GameButton
                  label="Ver resultado"
                  variant="primary"
                  compact={true}
                  onPress={handleGoToResult}
                  style={styles.resultButton}
                />
              ) : (
                <View style={styles.inputRow}>
                  <TouchableOpacity
                    style={[
                      styles.micButton,
                      isRecording && styles.micButtonActive,
                      micDisabled && COMMON_STYLES.disabled,
                    ]}
                    {...withSound(handleRecordVoice)}
                    disabled={micDisabled}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isRecording ? 'Parar gravação' : 'Perguntar por voz'
                    }
                  >
                    <Text style={styles.micButtonText}>
                      {isRecording ? '■ Parar' : '🎙 Falar'}
                    </Text>
                  </TouchableOpacity>

                  <TextInput
                    style={styles.textInput}
                    value={questionInput}
                    onChangeText={setQuestionInput}
                    placeholder="Pergunte..."
                    placeholderTextColor={COLORS.ash}
                    editable={!outOfTokens && !isRecording}
                    returnKeyType="send"
                    onSubmitEditing={handleSendText}
                  />

                  {questionInput.length > 0 && !isRecording && !outOfTokens ? (
                    <TouchableOpacity
                      style={styles.clearButton}
                      {...withSound(handleClearInput)}
                      accessibilityRole="button"
                      accessibilityLabel="Limpar pergunta"
                    >
                      <Text style={styles.clearButtonText}>✕ Limpar</Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    style={[
                      styles.sendButton,
                      sendDisabled && COMMON_STYLES.disabled,
                    ]}
                    {...withSound(handleSendText)}
                    disabled={sendDisabled}
                    accessibilityRole="button"
                  >
                    <Text style={styles.sendButtonText}>Enviar</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : null}

          {phase === 'detective_turn' ? (
            <DialogueBox
              speakerName="DETETIVE"
              speakerRole="detective"
              text={activeDialogueText}
              pageIndex={pageIndex}
              totalPages={questionPages.length}
              actionLabel="Avançar ›"
              onAction={handleAdvanceDialogue}
            />
          ) : null}

          {phase === 'waiting_reply' ? (
            <DialogueBox
              speakerName={suspect.name.toUpperCase()}
              speakerRole="suspect"
              text={`${suspect.name} está pensando...`}
              actionLabel="Aguarde..."
              onAction={() => {}}
              actionDisabled={true}
              isLoading={true}
            />
          ) : null}

          {phase === 'suspect_turn' ? (
            <DialogueBox
              speakerName={suspect.name.toUpperCase()}
              speakerRole="suspect"
              text={activeDialogueText}
              pageIndex={pageIndex}
              totalPages={answerPages.length}
              actionLabel={suspectActionLabel}
              onAction={handleAdvanceDialogue}
              isSpeaking={isSpeaking}
              onToggleSpeech={handleToggleSpeech}
            />
          ) : null}

          {phase === 'error' ? (
            <DialogueBox
              speakerName="INTERROGATÓRIO"
              speakerRole="system"
              text={errorMessage || 'Não foi possível obter resposta do suspeito.'}
              actionLabel="Tentar novamente"
              onAction={handleAdvanceDialogue}
            />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardWrapper: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyCard: {
    maxWidth: 420,
    width: '100%',
    borderRadius: RADII.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    backgroundColor: COLORS.surfaceTranslucent,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  emptyTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 20,
    color: COLORS.white,
    textAlign: 'center',
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  stage: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: SPACING.md,
    marginBottom: -12,
  },
  characterSlot: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  characterFront: {
    zIndex: 2,
  },
  characterBack: {
    zIndex: 1,
  },
  dialogueDock: {
    width: '100%',
    zIndex: 5,
  },
  inputBox: {
    width: '100%',
    borderRadius: RADII.lg,
    borderTopWidth: 3,
    borderTopColor: COLORS.paper,
    backgroundColor: 'rgba(12, 12, 13, 0.94)',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  inputHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  speakerGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flexShrink: 0,
  },
  detectiveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.paper,
  },
  speakerName: {
    fontFamily: FONTS.titleBold,
    fontSize: 13,
    letterSpacing: 1,
    color: COLORS.paper,
  },
  targetHint: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    color: COLORS.ash,
  },
  statusText: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 11.5,
    color: COLORS.ash,
    textAlign: 'right',
  },
  statusTextError: {
    color: COLORS.dangerSoft,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  micButton: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonActive: {
    backgroundColor: COLORS.crimson,
  },
  micButtonText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: COLORS.white,
  },
  textInput: {
    flex: 1,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.graphite,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.obsidian,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontFamily: FONTS.body,
    fontSize: 13,
    color: COLORS.white,
  },
  clearButton: {
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: COLORS.silver,
  },
  sendButton: {
    ...COMMON_STYLES.primaryButton,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  sendButtonText: {
    fontFamily: FONTS.titleBold,
    fontSize: 13,
    color: COLORS.white,
  },
  resultButton: {
    alignSelf: 'center',
    minWidth: 180,
  },
});
