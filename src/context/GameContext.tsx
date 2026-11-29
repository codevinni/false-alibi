import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getRandomStaticCase } from '../assets/cases';
import { aiService, INITIAL_TOKEN_BUDGET } from '../services/ai';
import { audioService } from '../services/audio';
import { DEFAULT_AUDIO_SETTINGS } from '../services/audio/audio.config';
import { storageService } from '../services/storage';
import { AppSettings, CaseType, CrimeCase, Game, GameStatus } from '../types';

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
  startNewCase: async () => { },
  askSuspect: async () => '',
  accuseSuspect: async () => false,
  clearCase: async () => { },
  updateSettings: async () => { },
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

/**
 * Provedor global do estado do jogo.
 * Orquestra `aiService`, casos estáticos e `storageService` mantendo o estado em React.
 */
export function GameProvider({ children }: GameProviderProps) {

  const [crimeCase, setCrimeCase] = useState<CrimeCase | undefined>(undefined);
  const [status, setStatus] = useState<GameStatus>('menu');
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [availableTokens, setAvailableTokens] = useState<number>(INITIAL_TOKEN_BUDGET);
  const [spentTokens, setSpentTokens] = useState<number>(0);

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
        setSettings(savedSettings);
        applyAudioSettings(savedSettings.soundSettings);
      }

      if (savedCase) {
        setCrimeCase(savedCase.crimeCase);
        setStatus(savedCase.status);
        setAvailableTokens(savedCase.availableTokens);
        setSpentTokens(savedCase.spentTokens);
        aiService.syncAvailableTokens(savedCase.availableTokens);
      }
    }

    hydrate();

    return () => { mounted = false; };

  }, []);

  const startNewCase = useCallback(

    async (preferredType?: CaseType) => {

      let nextCase: CrimeCase;

      try {

        const result = await aiService.generateCase(
          settings.apiKeys,
          preferredType,
        );

        nextCase = result.crimeCase;

      } catch {
        nextCase = getRandomStaticCase(preferredType);
      }

      const initialTokens = aiService.resetAvailableTokens(INITIAL_TOKEN_BUDGET);
      const nextStatus: GameStatus = 'em_andamento';

      setCrimeCase(nextCase);
      setStatus(nextStatus);
      setAvailableTokens(initialTokens);
      setSpentTokens(0);

      await storageService.saveCase({
        crimeCase: nextCase,
        status: nextStatus,
        availableTokens: initialTokens,
        spentTokens: 0,
      });
    },
    [settings.apiKeys],
  );

  const askSuspect = useCallback(

    async (suspectId: string, question: string): Promise<string> => {

      if (!crimeCase)
        throw new Error('Nenhum caso em andamento.');

      if (availableTokens <= 0)
        throw new Error('Sem tokens disponíveis.');

      const suspect = crimeCase.suspects.find(s => s.id === suspectId);

      if (!suspect)
        throw new Error(`Suspeito "${suspectId}" não encontrado no caso.`);

      const { answer, tokensUsed } = await aiService.askSuspect(
        settings.apiKeys,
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
      const nextStatus: GameStatus = nextAvailableTokens <= 0 ? 'derrota' : status;

      setCrimeCase(updatedCase);
      setAvailableTokens(nextAvailableTokens);
      setSpentTokens(nextSpentTokens);
      setStatus(nextStatus);

      await storageService.saveCase({
        crimeCase: updatedCase,
        status: nextStatus,
        availableTokens: nextAvailableTokens,
        spentTokens: nextSpentTokens,
      });

      return answer;
    },
    [crimeCase, availableTokens, spentTokens, status, settings.apiKeys],
  );

  const accuseSuspect = useCallback(

    async (suspectId: string): Promise<boolean> => {

      if (!crimeCase)
        throw new Error('Nenhum caso em andamento.');

      const isCulprit = crimeCase.culprit?.id === suspectId;
      const nextStatus: GameStatus = isCulprit ? 'vitoria' : 'derrota';

      setStatus(nextStatus);

      await storageService.saveCase({
        crimeCase,
        status: nextStatus,
        availableTokens,
        spentTokens,
      });

      return isCulprit;
    },
    [crimeCase, availableTokens, spentTokens],
  );

  const clearCase = useCallback(async () => {

    const initialTokens = aiService.resetAvailableTokens(INITIAL_TOKEN_BUDGET);

    setCrimeCase(undefined);
    setStatus('menu');
    setAvailableTokens(initialTokens);
    setSpentTokens(0);

    await storageService.clearCase();

  }, []);

  const updateSettings = useCallback(

    async (partial: Partial<AppSettings>) => {

      const nextSettings: AppSettings = {
        ...settings,
        ...partial,
      };

      setSettings(nextSettings);

      if (partial.soundSettings)
        applyAudioSettings(partial.soundSettings);

      await storageService.saveSettings(nextSettings);
    },
    [settings],
  );

  const value = useMemo<Game>(
    () => ({
      crimeCase, status, settings, availableTokens, spentTokens,
      startNewCase, askSuspect, accuseSuspect, clearCase, updateSettings,
    }),
    [
      crimeCase, status, settings, availableTokens, spentTokens,
      startNewCase, askSuspect, accuseSuspect, clearCase, updateSettings,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): Game {
  return useContext(GameContext);
}