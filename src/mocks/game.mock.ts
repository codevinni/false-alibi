import { DEFAULT_AUDIO_SETTINGS } from '../services/audio/audio.config';
import { AppSettings, Game } from '../types';
import { mockCrimeCase } from './case.mock';

const mockSettings: AppSettings = {
  soundSettings: DEFAULT_AUDIO_SETTINGS,
  apiKeys: [],
};

const mockGameActions: Pick<
  Game,
  'startNewCase' | 'askSuspect' | 'accuseSuspect' | 'clearCase' | 'updateSettings'
> = {
  startNewCase: async () => {},
  askSuspect: async () => '',
  accuseSuspect: async () => false,
  clearCase: async () => {},
  updateSettings: async () => {},
};

export const mockGameInProgress: Game = {
  crimeCase: mockCrimeCase,
  status: 'em_andamento',
  settings: mockSettings,
  availableTokens: 3,
  spentTokens: 2,
  elapsedTime: 120,
  ...mockGameActions,
};

export const mockGameVictory: Game = {
  crimeCase: mockCrimeCase,
  status: 'vitoria',
  settings: mockSettings,
  availableTokens: 1,
  spentTokens: 4,
  elapsedTime: 245,
  ...mockGameActions,
};

export const mockGameDefeat: Game = {
  crimeCase: mockCrimeCase,
  status: 'derrota',
  settings: mockSettings,
  availableTokens: 0,
  spentTokens: 5,
  elapsedTime: 310,
  ...mockGameActions,
};

export const mockGameMenu: Game = {
  status: 'menu',
  settings: mockSettings,
  availableTokens: 5,
  spentTokens: 0,
  elapsedTime: 0,
  ...mockGameActions,
};

export const mockGame: Game = mockGameInProgress;
