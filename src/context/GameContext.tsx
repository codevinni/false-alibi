import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { getRandomStaticCase } from '../assets/cases';
import { aiService, INITIAL_TOKEN_BUDGET } from '../services/ai';
import { audioService } from '../services/audio';
import { DEFAULT_AUDIO_SETTINGS } from '../services/audio/audio.config';
import { storageService } from '../services/storage';
import { AppSettings, CaseType, CrimeCase, Game, GameStatus } from '../types';

const ELAPSED_PERSIST_INTERVAL_SECONDS = 5;

const defaultSettings: AppSettings = {
  soundSettings: DEFAULT_AUDIO_SETTINGS,
  apiKeys: [],
};

const defaultGame: Game = {
  crimeCase: undefined,
  status: 'menu',
  settings: defaultSettings,
  availableTokens: INITIAL_TOKEN_BUDGET,
  spentTokens: 0,
  elapsedTime: 0,
  startNewCase: async () => {},
  askSuspect: async () => '',
  accuseSuspect: async () => false,
  clearCase: async () => {},
  updateSettings: async () => {},
};

const GameContext = createContext<Game>(defaultGame);

interface GameProviderProps {
  children: React.ReactNode;
}

function applyAudioSettings(sound: AppSettings['soundSettings']): void {
  audioService.setMasterVolume(sound.masterVolume);
  audioService.setBackgroundMusicVolume(sound.musicVolume);
  audioService.setSoundEffectVolume(sound.sfxVolume);
  audioService.setMuted(sound.muted);
}

function sanitizeElapsedTime(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return 0;
}

/**
 * Provedor global do estado do jogo.
 * Orquestra `aiService`, casos estáticos e `storageService` mantendo o estado em React.
 */
export function GameProvider({ children }: GameProviderProps) {
  const [crimeCase, setCrimeCase] = useState<CrimeCase | undefined>(undefined);
  const [status, setStatus] = useState<GameStatus>('menu');
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [availableTokens, setAvailableTokens] =
    useState<number>(INITIAL_TOKEN_BUDGET);
  const [spentTokens, setSpentTokens] = useState<number>(0);
  const [elapsedTime, setElapsedTime] = useState<number>(0);

  const settingsRef = useRef<AppSettings>(defaultSettings);
  const elapsedTimeRef = useRef<number>(0);
  const caseSnapshotRef = useRef<{
    crimeCase?: CrimeCase;
    status: GameStatus;
    availableTokens: number;
    spentTokens: number;
  }>({
    crimeCase: undefined,
    status: 'menu',
    availableTokens: INITIAL_TOKEN_BUDGET,
    spentTokens: 0,
  });

  caseSnapshotRef.current = {
    crimeCase,
    status,
    availableTokens,
    spentTokens,
  };

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      const [savedSettings, savedCase] = await Promise.all([
        storageService.getSettings(),
        storageService.getCase(),
      ]);

      if (!mounted) {
        return;
      }

      if (savedSettings) {
        const mergedSettings: AppSettings = {
          soundSettings: {
            ...DEFAULT_AUDIO_SETTINGS,
            ...savedSettings.soundSettings,
          },
          apiKeys: Array.isArray(savedSettings.apiKeys)
            ? savedSettings.apiKeys
            : [],
        };
        settingsRef.current = mergedSettings;
        setSettings(mergedSettings);
        applyAudioSettings(mergedSettings.soundSettings);
      }

      if (savedCase) {
        const restoredElapsed = sanitizeElapsedTime(savedCase.elapsedTime);
        elapsedTimeRef.current = restoredElapsed;
        setCrimeCase(savedCase.crimeCase);
        setStatus(savedCase.status);
        setAvailableTokens(savedCase.availableTokens);
        setSpentTokens(savedCase.spentTokens);
        setElapsedTime(restoredElapsed);
        aiService.syncAvailableTokens(savedCase.availableTokens);
      }
    }

    hydrate();

    return () => {
      mounted = false;
    };
  }, []);

  const hasActiveCase = Boolean(crimeCase);

  // Conta o tempo de investigação em segundos apenas enquanto o caso está em andamento.
  useEffect(() => {
    if (status !== 'em_andamento' || !hasActiveCase) {
      return;
    }

    const persistCurrentElapsed = () => {
      const snapshot = caseSnapshotRef.current;
      if (!snapshot.crimeCase || snapshot.status !== 'em_andamento') {
        return;
      }
      storageService
        .saveCase({
          crimeCase: snapshot.crimeCase,
          status: snapshot.status,
          availableTokens: snapshot.availableTokens,
          spentTokens: snapshot.spentTokens,
          elapsedTime: elapsedTimeRef.current,
        })
        .catch(() => {});
    };

    const intervalId = setInterval(() => {
      const next = elapsedTimeRef.current + 1;
      elapsedTimeRef.current = next;
      setElapsedTime(next);

      if (next % ELAPSED_PERSIST_INTERVAL_SECONDS === 0) {
        persistCurrentElapsed();
      }
    }, 1000);

    const appStateSubscription = AppState.addEventListener(
      'change',
      nextState => {
        if (nextState !== 'active') {
          persistCurrentElapsed();
        }
      },
    );

    return () => {
      clearInterval(intervalId);
      appStateSubscription.remove();
    };
  }, [status, hasActiveCase]);

  const startNewCase = useCallback(async (preferredType?: CaseType) => {
    let nextCase: CrimeCase;

    try {
      const result = await aiService.generateCase(
        settingsRef.current.apiKeys,
        preferredType,
      );

      nextCase = result.crimeCase;
    } catch {
      nextCase = getRandomStaticCase(preferredType);
    }

    const initialTokens = aiService.resetAvailableTokens(INITIAL_TOKEN_BUDGET);
    const nextStatus: GameStatus = 'em_andamento';

    elapsedTimeRef.current = 0;
    setCrimeCase(nextCase);
    setStatus(nextStatus);
    setAvailableTokens(initialTokens);
    setSpentTokens(0);
    setElapsedTime(0);

    await storageService.saveCase({
      crimeCase: nextCase,
      status: nextStatus,
      availableTokens: initialTokens,
      spentTokens: 0,
      elapsedTime: 0,
    });
  }, []);

  const askSuspect = useCallback(
    async (suspectId: string, question: string): Promise<string> => {
      if (!crimeCase) {
        throw new Error('Nenhum caso em andamento.');
      }

      if (availableTokens <= 0) {
        throw new Error('Sem tokens disponíveis.');
      }

      const suspect = crimeCase.suspects.find(s => s.id === suspectId);

      if (!suspect) {
        throw new Error(`Suspeito "${suspectId}" não encontrado no caso.`);
      }

      const { answer, tokensUsed } = await aiService.askSuspect(
        settingsRef.current.apiKeys,
        crimeCase,
        suspect,
        question,
      );

      const updatedSuspects = crimeCase.suspects.map(item =>
        item.id === suspectId
          ? {
              ...item,
              interrogationHistory: {
                messages: [
                  ...(item.interrogationHistory?.messages ?? []),
                  { type: 'pergunta' as const, content: question },
                  { type: 'resposta' as const, content: answer },
                ],
              },
            }
          : item,
      );

      const updatedCulprit =
        updatedSuspects.find(s => s.id === crimeCase.culprit.id) ??
        crimeCase.culprit;

      const updatedCase: CrimeCase = {
        ...crimeCase,
        suspects: updatedSuspects,
        culprit: updatedCulprit,
      };

      const nextAvailableTokens = aiService.getAvailableTokens();
      const nextSpentTokens = spentTokens + tokensUsed;
      const nextStatus: GameStatus =
        nextAvailableTokens <= 0 ? 'derrota' : status;

      setCrimeCase(updatedCase);
      setAvailableTokens(nextAvailableTokens);
      setSpentTokens(nextSpentTokens);
      setStatus(nextStatus);

      await storageService.saveCase({
        crimeCase: updatedCase,
        status: nextStatus,
        availableTokens: nextAvailableTokens,
        spentTokens: nextSpentTokens,
        elapsedTime: elapsedTimeRef.current,
      });

      return answer;
    },
    [crimeCase, availableTokens, spentTokens, status],
  );

  const accuseSuspect = useCallback(
    async (suspectId: string): Promise<boolean> => {
      if (!crimeCase) {
        throw new Error('Nenhum caso em andamento.');
      }

      const isCulprit = crimeCase.culprit?.id === suspectId;
      const nextStatus: GameStatus = isCulprit ? 'vitoria' : 'derrota';

      setStatus(nextStatus);

      await storageService.saveCase({
        crimeCase,
        status: nextStatus,
        availableTokens,
        spentTokens,
        elapsedTime: elapsedTimeRef.current,
      });

      return isCulprit;
    },
    [crimeCase, availableTokens, spentTokens],
  );

  const clearCase = useCallback(async () => {
    const initialTokens = aiService.resetAvailableTokens(INITIAL_TOKEN_BUDGET);

    elapsedTimeRef.current = 0;
    setCrimeCase(undefined);
    setStatus('menu');
    setAvailableTokens(initialTokens);
    setSpentTokens(0);
    setElapsedTime(0);

    await storageService.clearCase();
  }, []);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const current = settingsRef.current;
    const nextSettings: AppSettings = {
      ...current,
      ...partial,
      soundSettings: partial.soundSettings
        ? { ...current.soundSettings, ...partial.soundSettings }
        : current.soundSettings,
    };

    settingsRef.current = nextSettings;
    setSettings(nextSettings);

    if (partial.soundSettings) {
      applyAudioSettings(nextSettings.soundSettings);
    }

    await storageService.saveSettings(nextSettings);
  }, []);

  const value = useMemo<Game>(
    () => ({
      crimeCase,
      status,
      settings,
      availableTokens,
      spentTokens,
      elapsedTime,
      startNewCase,
      askSuspect,
      accuseSuspect,
      clearCase,
      updateSettings,
    }),
    [
      crimeCase,
      status,
      settings,
      availableTokens,
      spentTokens,
      elapsedTime,
      startNewCase,
      askSuspect,
      accuseSuspect,
      clearCase,
      updateSettings,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): Game {
  return useContext(GameContext);
}
