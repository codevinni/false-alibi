/* Serviço de síntese de fala usando a biblioteca react-native-speech */

import Speech from '@mhpdev/react-native-speech';
import { VoiceProfile, VoiceSubject } from '../../types/voice.services.types';
import { InstalledVoice, VOICE_CATALOG } from './voiceConfig';
import {
  buildCaseVoiceIdentities,
  buildVoiceIdentity,
  VoiceIdentity,
} from './voiceIdentity';

const LANGUAGE = 'pt-BR';

// Motor de voz do Google: é onde estão as vozes do catálogo
const GOOGLE_TTS_ENGINE = 'com.google.android.tts';

// Prefere a versão local (funciona sem internet); se faltar, usa a de rede, que tem o mesmo timbre
const VOICE_VARIANTS = ['-local', '-network'];

// Tempo máximo de espera pelo fim de cada frase, segurança contra travamento
const BASE_TIMEOUT_MS = 10000;
const TIMEOUT_PER_CHAR_MS = 120;

// Formato do evento emitido pela biblioteca de TTS
interface SpeechEvent {
  id: string;
}

interface SentenceOptions {
  pitch: number;
  rate: number;
  volume: number;
  voice?: string;
}

// Identifica a fala em andamento
let currentRun = 0;

// Timer ativo da pausa entre frases (cancelado imediatamente em stopSpeaking)
let activePauseTimer: ReturnType<typeof setTimeout> | null = null;
let activePauseResolve: (() => void) | null = null;

// Vozes reservadas para os suspeitos do caso atual (id do suspeito → identidade)
let caseIdentities = new Map<string, VoiceIdentity>();
let preparing: Promise<void> | null = null;

function cancelActivePause(): void {
  if (activePauseTimer) {
    clearTimeout(activePauseTimer);
    activePauseTimer = null;
  }
  if (activePauseResolve) {
    const resolve = activePauseResolve;
    activePauseResolve = null;
    resolve();
  }
}

const waitPause = (ms: number): Promise<void> =>
  new Promise(resolve => {
    cancelActivePause();
    activePauseResolve = resolve;
    activePauseTimer = setTimeout(() => {
      activePauseTimer = null;
      activePauseResolve = null;
      resolve();
    }, ms);
  });

let cachedVoices: InstalledVoice[] | null = null;

/**
 * Usa o motor do Google quando ele está instalado
 * Em alguns aparelhos (ex.: Samsung) o motor padrão é outro, sem as vozes do catálogo
 */
async function selectGoogleEngine(): Promise<void> {
  try {
    const engines = await Speech.getEngines();
    if (engines.some(engine => engine.name === GOOGLE_TTS_ENGINE)) {
      await Speech.setEngine(GOOGLE_TTS_ENGINE);
    }
  } catch {
    // Mantém o motor padrão do aparelho
  }
}

/**
 * Vozes do catálogo instaladas no aparelho, na ordem do catálogo
 * Lista vazia significa usar a voz padrão do sistema
 */
async function getInstalledVoices(): Promise<InstalledVoice[]> {
  if (cachedVoices) {
    return cachedVoices;
  }

  let deviceVoices: { identifier: string }[];
  try {
    await selectGoogleEngine();
    deviceVoices = await Speech.getAvailableVoices(LANGUAGE);
  } catch {
    // Sem cache: tenta de novo na próxima fala
    return [];
  }

  cachedVoices = VOICE_CATALOG.flatMap(entry => {
    const installed = VOICE_VARIANTS.map(variant =>
      deviceVoices.find(voice => voice.identifier.includes(entry.key + variant)),
    ).find(Boolean);
    return installed ? [{ ...entry, identifier: installed.identifier }] : [];
  });
  return cachedVoices;
}

// Remove marcações que a voz leria em voz alta
function cleanText(text: string): string {
  return text
    .replace(/\*[^*]*\*/g, ' ')
    .replace(/[*_#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Divide o texto em frases para poder fazer pausas entre elas
function splitSentences(text: string): string[] {
  const sentences = text.match(/[^.!?…]+[.!?…]*/g) ?? [text];
  return sentences.map(sentence => sentence.trim()).filter(Boolean);
}

/**
 * Reserva uma voz distinta para cada suspeito do caso. Pode ser chamada de
 * novo a cada caso; falas pedidas enquanto ela roda esperam o resultado
 */
export function prepareVoices(suspects: VoiceSubject[]): Promise<void> {
  const task = getInstalledVoices().then(voices => {
    caseIdentities = buildCaseVoiceIdentities(suspects, voices);
  });
  preparing = task;
  return task.finally(() => {
    if (preparing === task) {
      preparing = null;
    }
  });
}

// Voz do suspeito: a reservada no caso ou, se não houver, uma calculada pelo perfil
async function resolveIdentity(profile: VoiceProfile): Promise<VoiceIdentity> {
  if (preparing) {
    await preparing.catch(() => undefined);
  }
  const reserved = profile.id ? caseIdentities.get(profile.id) : undefined;
  if (reserved) {
    return reserved;
  }
  const id =
    profile.id ?? `${profile.gender}|${profile.personality}|${profile.age}`;
  return buildVoiceIdentity({ ...profile, id }, await getInstalledVoices());
}

/**
 * Fala uma frase e só resolve quando ela termina ou é interrompida
 */
function speakSentence(content: string, options: SentenceOptions): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    let currentId: string | null = null;
    // id da fala -> true se terminou com erro
    const ended = new Map<string, boolean>();

    const subscriptions = [
      Speech.onFinish(({ id }: SpeechEvent) => handleEnd(id, false)),
      Speech.onStopped(({ id }: SpeechEvent) => handleEnd(id, false)),
      Speech.onError(({ id }: SpeechEvent) => handleEnd(id, true)),
    ];

    const timer = setTimeout(
      () => done(),
      BASE_TIMEOUT_MS + content.length * TIMEOUT_PER_CHAR_MS,
    );

    function done(error?: Error) {
      clearTimeout(timer);
      subscriptions.forEach(subscription => subscription.remove());
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    }

    // Apenas encerra quando o evento é da fala atual
    function check() {
      if (currentId === null || !ended.has(currentId)) {
        return;
      }
      done(
        ended.get(currentId)
          ? new Error('Falha ao sintetizar a voz')
          : undefined,
      );
    }

    // Guarda o evento mesmo que chegue antes de identificar o id da fala
    function handleEnd(id: string, failed: boolean) {
      ended.set(id, failed);
      check();
    }

    Speech.speak(content, { language: LANGUAGE, ...options })
      .then(id => {
        currentId = id;
        check();
      })
      .catch(error => {
        done(error instanceof Error ? error : new Error(String(error)));
      });
  });
}

/**
 * Fala o texto com a voz única do suspeito (tom, velocidade, volume e ritmo)
 * Apenas resolve quando a fala termina ou é interrompida
 */
export async function speak(text: string, profile: VoiceProfile): Promise<void> {
  const sentences = splitSentences(cleanText(text));
  if (sentences.length === 0) {
    return;
  }

  // Marca esta fala como a atual, qualquer fala anterior para imediatamente
  const run = ++currentRun;
  cancelActivePause();
  await Speech.stop();

  if (run !== currentRun) {
    return;
  }

  const identity = await resolveIdentity(profile);
  if (run !== currentRun) {
    return;
  }

  const options: SentenceOptions = {
    pitch: identity.pitch,
    rate: identity.rate,
    volume: identity.volume,
    voice: identity.voice,
  };

  for (let i = 0; i < sentences.length; i++) {
    if (run !== currentRun) {
      return;
    }
    await speakSentence(sentences[i], options);
    // Pausa entre frases (interrompível imediatamente por stopSpeaking)
    if (i < sentences.length - 1 && run === currentRun) {
      await waitPause(identity.pauseMs);
    }
  }
}

export async function stopSpeaking(): Promise<void> {
  currentRun++;
  cancelActivePause();
  await Speech.stop();
}
