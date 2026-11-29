import { CaseType, CrimeCase, Suspect } from '../../types';
import { CASE_TYPE_DEFAULT_SCENE } from '../media/imageAssets';
import { buildCasePrompt, buildInterrogationPrompt } from './prompts';

export const INITIAL_TOKEN_BUDGET = 10000;
export const DEFAULT_CASE_TIMEOUT_MS = 15000;
export const DEFAULT_INTERROGATION_TIMEOUT_MS = 15000;

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

const CASE_TYPES: CaseType[] = ['assassinato', 'roubo_banco', 'sequestro', 'furto_arte'];

export interface ApiKeyValidationResult {
  valid: boolean;
  hasQuota: boolean;
  error?: string;
}

export interface GenerateCaseResult {
  crimeCase: CrimeCase;
  tokensUsed: number;
}

export interface AskSuspectResult {
  answer: string;
  tokensUsed: number;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    totalTokenCount?: number;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

let availableTokens = INITIAL_TOKEN_BUDGET;
let keyRotationIndex = 0;

/**
 * Remove cercas markdown e extrai o trecho JSON `{ ... }` da resposta da IA.
 */
function extractJsonString(rawText: string): string {

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');

  if (firstBrace >= 0 && lastBrace > firstBrace)
    return cleaned.slice(firstBrace, lastBrace + 1);

  return cleaned;
}

/**
 * Desempacota um JSON de caso criminal para o tipo `CrimeCase`.
 */
export function unpackCrimeCase(raw: string | Record<string, unknown>,): CrimeCase {

  const data = (
    typeof raw === 'string' ? JSON.parse(extractJsonString(raw)) : raw
  ) as CrimeCase;

  const suspects: Suspect[] = data.suspects.map(suspect => ({
    ...suspect,
    interrogationHistory: suspect.interrogationHistory ?? { messages: [] },
  }));

  const culprit = suspects.find(s => s.isGuilty);

  if (!culprit)
    throw new Error('Caso inválido: culpado não encontrado.');

  return {
    ...data,
    suspects,
    culprit,
    sceneImageId: CASE_TYPE_DEFAULT_SCENE[data.type],
  };
}

/**
 * Desempacota o JSON de resposta do interrogatório para texto simples.
 */
export function unpackInterrogationResponse(rawText: string): string {

  const data = JSON.parse(extractJsonString(rawText)) as { content?: string };
  const content = data.content?.trim();

  if (!content)
    throw new Error('Resposta do suspeito vazia.');

  return content;
}

/**
 * Monta a URL do endpoint Gemini com a chave de API informada.
 */
function getGeminiUrl(apiKey: string): string {
  return `${GEMINI_BASE_URL}/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Executa uma chamada HTTP à API Gemini com uma chave específica e timeout.
 */
async function callGeminiWithKey(apiKey: string, prompt: string, timeoutMs: number,
): Promise<{ text: string; tokensUsed: number }> {

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {

    const response = await fetch(getGeminiUrl(apiKey), {

      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          thinkingConfig: {
            thinkingLevel: 'MINIMAL',
          },
        },
      }),

    });

    const payload = (await response.json()) as GeminiResponse;

    if (!response.ok)
      throw new Error(payload.error?.message ?? `Erro HTTP ${response.status} na API Gemini.`);

    const text = payload.candidates?.[0]?.content?.parts?.map(part => part.text ?? '').join('').trim() ?? '';

    if (!text)
      throw new Error('Resposta vazia retornada pela API Gemini.');

    const tokensUsed =
      payload.usageMetadata?.totalTokenCount ??
      Math.max(1, Math.ceil((prompt.length + text.length) / 4));

    return { text, tokensUsed };

  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Alterna entre as chaves configuradas, tenta a próxima em caso de falha e desconta os tokens gastos.
 */
async function callWithKeyRotation(apiKeys: string[], prompt: string, timeoutMs: number,
): Promise<{ text: string; tokensUsed: number }> {

  const validKeys = apiKeys.map(k => k.trim()).filter(Boolean);

  if (validKeys.length === 0)
    throw new Error('Nenhuma chave de API configurada.');

  const startIndex = keyRotationIndex % validKeys.length;
  keyRotationIndex = (keyRotationIndex + 1) % validKeys.length;

  for (let offset = 0; offset < validKeys.length; offset++) {

    const key = validKeys[(startIndex + offset) % validKeys.length];

    try {

      const result = await callGeminiWithKey(key, prompt, timeoutMs);
      availableTokens = Math.max(0, availableTokens - result.tokensUsed);

      return result;

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError')
        throw new Error('Tempo limite excedido na chamada à API de IA.');
    }
  }

  throw new Error('Falha ao chamar a API de IA com todas as chaves configuradas.');
}

/**
 * Gera um novo caso criminal via API Gemini usando o prompt de geração de caso.
 * Em caso de timeout ou falha na API, lança erro para que o chamador faça fallback.
 */
export async function generateCase(apiKeys: string[], preferredType?: CaseType, timeoutMs: number = DEFAULT_CASE_TIMEOUT_MS,
): Promise<GenerateCaseResult> {

  const caseType = preferredType ?? CASE_TYPES[Math.floor(Math.random() * CASE_TYPES.length)];
  const prompt = buildCasePrompt(caseType);

  const { text, tokensUsed } = await callWithKeyRotation(
    apiKeys,
    prompt,
    timeoutMs,
  );

  const crimeCase = unpackCrimeCase(text);

  return { crimeCase, tokensUsed };
}

/**
 * Envia uma pergunta ao suspeito usando o prompt de interrogatório e retorna a fala desempacotada.
 */
export async function askSuspect(apiKeys: string[], crimeCase: CrimeCase, suspect: Suspect,
  question: string, timeoutMs: number = DEFAULT_INTERROGATION_TIMEOUT_MS,
): Promise<AskSuspectResult> {

  const prompt = buildInterrogationPrompt(crimeCase, suspect, question);

  const { text, tokensUsed } = await callWithKeyRotation(
    apiKeys,
    prompt,
    timeoutMs,
  );

  const answer = unpackInterrogationResponse(text);

  return { answer, tokensUsed };
}

/**
 * Valida se uma chave de API Gemini é válida e possui quota disponível.
 */
export async function validateApiKey(
  apiKey: string,
): Promise<ApiKeyValidationResult> {
  const trimmedKey = apiKey.trim();

  if (!trimmedKey) {
    return { valid: false, hasQuota: false, error: 'Chave vazia.' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(getGeminiUrl(trimmedKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Responda apenas: ok' }] }],
        generationConfig: {
          maxOutputTokens: 2,
          thinkingConfig: {
            thinkingLevel: 'MINIMAL',
          },
        },
      }),
    });

    if (response.ok) {
      return { valid: true, hasQuota: true };
    }

    const payload = (await response.json()) as GeminiResponse;
    const errorMessage =
      payload.error?.message ?? `Erro HTTP ${response.status} na API Gemini.`;

    return {
      valid: response.status === 429,
      hasQuota: false,
      error: errorMessage,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Falha ao validar chave.';
    return { valid: false, hasQuota: false, error: message };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Retorna a quantidade atual de tokens disponíveis na partida.
 */
export function getAvailableTokens(): number {
  return availableTokens;
}

/**
 * Sincroniza o saldo de tokens (ex.: ao restaurar um caso salvo do storage).
 */
export function syncAvailableTokens(tokens: number): void {
  availableTokens = Math.max(0, tokens);
}

/**
 * Reseta o saldo de tokens para o orçamento inicial de uma nova partida.
 */
export function resetAvailableTokens(budget: number = INITIAL_TOKEN_BUDGET): number {
  availableTokens = Math.max(0, budget);
  return availableTokens;
}

export const aiService = {
  generateCase,
  askSuspect,
  validateApiKey,
  unpackCrimeCase,
  unpackInterrogationResponse,
  getAvailableTokens,
  syncAvailableTokens,
  resetAvailableTokens,
};