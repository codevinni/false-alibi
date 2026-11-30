/* Serviço de reconhecimento de fala (voz para texto) */

import {
  DeviceEventEmitter,
  EventSubscription,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import type {
  SpeechErrorEvent,
  SpeechResultsEvent,
} from '@react-native-voice/voice';

const LANGUAGE = 'pt-BR';

// Tempo máximo de escuta antes de encerrar sozinho
const LISTEN_TIMEOUT_MS = 20000;

// Tempo de espera pelo resultado final depois de stopListening()
const STOP_FALLBACK_MS = 1500;

/** 
 * Códigos do SpeechRecognizer do Android 
 * 6 = tempo esgotado sem fala, 7 = nada reconhecido
 */
const NO_SPEECH_ERROR_CODES = ['6', '7'];

/** 
 * Códigos de erro que podem ser resolvidos reiniciando o serviço de reconhecimento 
 * 11 = o serviço de reconhecimento do Android falhou porque o reconhecedor anterior não foi liberado a tempo
 */
const RETRYABLE_ERROR_CODES = ['11'];
const MAX_RETRIES = 2;

// Pausa entre liberar o reconhecedor antigo e iniciar um novo
const RESTART_DELAY_MS = 300;

interface PendingListen {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
}

let pending: PendingListen | null = null;
let lastPartial = '';
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let handlersBound = false;
let retriesLeft = 0;
/**
 * Módulo nativo do @react-native-voice/voice.
 *
 * O JavaScript da biblioteca procura NativeModules.Voice, mas no Android o módulo se registra como "RCTVoice". 
 * O módulo nativo é chamado direto aqui, procurando pelos dois nomes.
 */
interface NativeVoiceModule {
  startSpeech(...args: unknown[]): void;
  stopSpeech(callback: (error?: string | false) => void): void;
  destroySpeech(callback: (error?: string | false) => void): void;
  // o Android responde (true/false, false) e, em caso de falha, (false, mensagem)
  isSpeechAvailable(
    callback: (available: boolean | 0 | 1, error?: string | false) => void,
  ): void;
}

function getNativeVoice(): NativeVoiceModule | null {
  return (NativeModules.Voice ?? NativeModules.RCTVoice ?? null) as
    | NativeVoiceModule
    | null;
}

function requireNativeVoice(): NativeVoiceModule {
  const native = getNativeVoice();
  if (!native) {
    throw new Error(
      'Módulo nativo de voz não encontrado. Reinstale o app (npm run android)',
    );
  }
  return native;
}

// Transforma as funções com callback do módulo nativo em Promises
function nativeCall(
  method: 'stopSpeech' | 'destroySpeech',
): Promise<void> {
  const native = getNativeVoice();
  if (!native) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    native[method]((error?: string | false) => {
      if (error) {
        reject(new Error(error));
      } else {
        resolve();
      }
    });
  });
}

const Voice = {
  onSpeechPartialResults: null as ((event: SpeechResultsEvent) => void) | null,
  onSpeechResults: null as ((event: SpeechResultsEvent) => void) | null,
  onSpeechError: null as ((event: SpeechErrorEvent) => void) | null,

  isAvailable(): Promise<boolean> {
    const native = requireNativeVoice();
    return new Promise((resolve, reject) => {
      native.isSpeechAvailable((available, error) => {
        if (error) {
          reject(new Error(String(error)));
        } else {
          resolve(Boolean(available));
        }
      });
    });
  },

  start(locale: string): Promise<void> {
    const native = requireNativeVoice();
    return new Promise((resolve, reject) => {
      // o Android chama o callback com false quando deu certo
      const callback = (error?: string | false) => {
        if (error) {
          reject(new Error(String(error)));
        } else {
          resolve();
        }
      };
      if (Platform.OS === 'android') {
        native.startSpeech(
          locale,
          {
            EXTRA_LANGUAGE_MODEL: 'LANGUAGE_MODEL_FREE_FORM',
            EXTRA_MAX_RESULTS: 5,
            EXTRA_PARTIAL_RESULTS: true,
            REQUEST_PERMISSIONS_AUTO: true,
          },
          callback,
        );
      } else {
        native.startSpeech(locale, callback);
      }
    });
  },

  stop: () => nativeCall('stopSpeech'),
  destroy: () => nativeCall('destroySpeech'),
};

// Eventos que o módulo nativo emite (mesmos nomes usados pela biblioteca)
let subscriptions: EventSubscription[] = [];

function subscribeEvents() {
  if (subscriptions.length > 0) {
    return;
  }
  subscriptions = [
    DeviceEventEmitter.addListener('onSpeechPartialResults', event =>
      Voice.onSpeechPartialResults?.(event),
    ),
    DeviceEventEmitter.addListener('onSpeechResults', event =>
      Voice.onSpeechResults?.(event),
    ),
    DeviceEventEmitter.addListener('onSpeechError', event =>
      Voice.onSpeechError?.(event),
    ),
  ];
}

function delay(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms));
}

// Destrói o SpeechRecognizer, encerra a conexão com o serviço do Android, a próxima escuta começa do zero
async function releaseRecognizer() {
  try {
    await Voice.destroy();
  } catch {
  }
}

// Libera o reconhecedor antigo, espera o serviço desconectar e começa a ouvir
async function startRecognizer(current: PendingListen) {
  await releaseRecognizer();
  await delay(RESTART_DELAY_MS);

  // A escuta pode ter sido encerrada (Parar/sair da tela) 
  if (pending !== current) {
    return;
  }

  try {
    await Voice.start(LANGUAGE);
  } catch (error) {
    fail(error instanceof Error ? error : new Error(String(error)));
  }
}

function clearStopTimer() {
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
}

function finish(text: string) {
  clearStopTimer();
  if (!pending) {
    return;
  }
  const current = pending;
  pending = null;
  current.resolve(text.trim());
  releaseRecognizer();
}

function fail(error: Error) {
  clearStopTimer();
  if (!pending) {
    return;
  }
  const current = pending;
  pending = null;
  current.reject(error);
  releaseRecognizer();
}

function getErrorCode(event: SpeechErrorEvent): string {
  const code = event.error?.code ?? event.error?.message?.split('/')[0];
  return String(code ?? '');
}

function bindHandlers() {
  if (handlersBound) {
    return;
  }
  handlersBound = true;
  subscribeEvents();

  Voice.onSpeechPartialResults = (event: SpeechResultsEvent) => {
    lastPartial = event.value?.[0] ?? lastPartial;
  };

  Voice.onSpeechResults = (event: SpeechResultsEvent) => {
    finish(event.value?.[0] ?? lastPartial);
  };

  Voice.onSpeechError = (event: SpeechErrorEvent) => {
    const code = getErrorCode(event);

    // Serviço desconectou antes de ouvir algo: reinicia sem o jogador notar
    if (
      RETRYABLE_ERROR_CODES.includes(code) &&
      pending &&
      !lastPartial &&
      retriesLeft > 0
    ) {
      retriesLeft--;
      startRecognizer(pending);
      return;
    }

    if (NO_SPEECH_ERROR_CODES.includes(code)) {
      finish(lastPartial);
      return;
    }
    fail(new Error(event.error?.message ?? 'Erro no reconhecimento de voz'));
  };
}

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  const permission = PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
  if (await PermissionsAndroid.check(permission)) {
    return true;
  }

  const result = await PermissionsAndroid.request(permission, {
    title: 'Permissão de microfone',
    message:
      'O False Alibi precisa do microfone para ouvir suas perguntas aos suspeitos',
    buttonPositive: 'Permitir',
    buttonNegative: 'Negar',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Escuta o jogador e devolve a transcrição
 * Para sozinho quando a pessoa para de falar
 * Retorna string vazia se nada foi reconhecido
 */
export async function listen(): Promise<string> {
  // Falha se o módulo nativo não está no app instalado
  requireNativeVoice();

  if (!(await requestPermissions())) {
    throw new Error('Permissão de microfone negada');
  }
  if (!(await Voice.isAvailable())) {
    throw new Error('Reconhecimento de voz indisponível neste dispositivo');
  }

  bindHandlers();

  // Encerra qualquer escuta anterior que ainda esteja pendente
  finish('');

  lastPartial = '';
  retriesLeft = MAX_RETRIES;

  return new Promise<string>((resolve, reject) => {
    const current: PendingListen = { resolve, reject };
    pending = current;

    // Se nenhum resultado chegar, encerra a escuta
    setTimeout(() => {
      if (pending === current) {
        stopListening();
      }
    }, LISTEN_TIMEOUT_MS);

    startRecognizer(current);
  });
}

// Interrompe a escuta
export async function stopListening(): Promise<void> {
  try {
    await Voice.stop();
  } catch {
  }

  if (pending && !stopTimer) {
    // Se o resultado final não chegar, devolve o parcial para não travar
    stopTimer = setTimeout(() => finish(lastPartial), STOP_FALLBACK_MS);
  }
}