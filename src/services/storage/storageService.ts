import { AppSettings, CrimeCase, GameStatus } from '../../types';

const CASE_STORAGE_KEY = '@false_alibi:case';
const SETTINGS_STORAGE_KEY = '@false_alibi:settings';

export interface StoredCaseState {
  crimeCase: CrimeCase;
  status: GameStatus;
  availableTokens: number;
  spentTokens: number;
  elapsedTime?: number;
}

interface AsyncStorageLike {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

// Fallback em memória caso o módulo nativo não esteja disponível
const memoryFallback = new Map<string, string>();
let cachedAsyncStorage: AsyncStorageLike | null | undefined;

// Chama o módulo AsyncStorage nativo do React Native
function getAsyncStorage(): AsyncStorageLike | null {

  if (cachedAsyncStorage !== undefined)
    return cachedAsyncStorage;

  try {

    const asyncStorageModule = require('@react-native-async-storage/async-storage') as {
      default?: AsyncStorageLike;
    };

    cachedAsyncStorage = asyncStorageModule?.default ?? null;

  } catch {
    cachedAsyncStorage = null;
  }

  return cachedAsyncStorage;
}

async function setItem(key: string, value: string): Promise<void> {

  const storage = getAsyncStorage();

  if (storage) {

    try {
      await storage.setItem(key, value);
      return;
    } catch {
      // Armazena em memória se o módulo nativo estiver indisponível
    }
  }

  memoryFallback.set(key, value);
}

async function getItem(key: string): Promise<string | null> {

  const storage = getAsyncStorage();

  if (storage) {

    try {
      return await storage.getItem(key);
    } catch {
      // Obtem da memória se o módulo nativo estiver indisponível
    }
  }

  return memoryFallback.get(key) ?? null;
}

async function removeItem(key: string): Promise<void> {

  const storage = getAsyncStorage();

  if (storage) {

    try {
      await storage.removeItem(key);
      return;
    } catch {
      // Remove da memória se o módulo nativo estiver indisponível
    }
  }

  memoryFallback.delete(key);
}

/**
 * Armazena o estado completo do caso atual no armazenamento local.
 */
export async function saveCase(caseState: StoredCaseState): Promise<void> {
  await setItem(CASE_STORAGE_KEY, JSON.stringify(caseState));
}

/**
 * Recupera o caso armazenado localmente, ou null se não houver nenhum salvo.
 */
export async function getCase(): Promise<StoredCaseState | null> {

  const raw = await getItem(CASE_STORAGE_KEY);

  if (!raw)
    return null;

  try {
    return JSON.parse(raw) as StoredCaseState;
  } catch {
    return null;
  }
}

/**
 * Remove o caso salvo do armazenamento local.
 */
export async function clearCase(): Promise<void> {
  await removeItem(CASE_STORAGE_KEY);
}

/**
 * Persiste as configurações do aplicativo (áudio e chaves de API) separadamente do caso.
 */
export async function saveSettings(settings: AppSettings): Promise<void> {
  await setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

/**
 * Resgata as configurações salvas localmente, ou null se ainda não existirem.
 */
export async function getSettings(): Promise<AppSettings | null> {

  const raw = await getItem(SETTINGS_STORAGE_KEY);

  if (!raw)
    return null;

  try {
    return JSON.parse(raw) as AppSettings;
  } catch {
    return null;
  }
}

export const storageService = {
  saveCase,
  getCase,
  clearCase,
  saveSettings,
  getSettings,
};