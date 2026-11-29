import { getRandomStaticCase, STATIC_CASES } from '../src/assets/cases';
import {
  aiService,
  buildCasePrompt,
  buildInterrogationPrompt,
  INITIAL_TOKEN_BUDGET,
} from '../src/services/ai';
import { storageService } from '../src/services/storage';
import { DEFAULT_AUDIO_SETTINGS } from '../src/services/audio/audio.config';

describe('aiService', () => {
  beforeEach(() => {
    aiService.resetAvailableTokens(INITIAL_TOKEN_BUDGET);
    jest.restoreAllMocks();
  });

  test('buildCasePrompt preenche o tipo do caso no prompt', () => {
    const prompt = buildCasePrompt('roubo_banco');
    expect(prompt).toContain('- Tipo do caso solicitado: roubo_banco');
  });

  test('buildInterrogationPrompt preenche contexto, ficha, histórico e pergunta', () => {
    const crimeCase = getRandomStaticCase('furto_arte');
    const suspect = crimeCase.suspects[0];
    const prompt = buildInterrogationPrompt(
      crimeCase,
      suspect,
      'Onde você estava às 22h00?',
    );

    expect(prompt).toContain(crimeCase.title);
    expect(prompt).toContain(suspect.name);
    expect(prompt).toContain('Onde você estava às 22h00?');
  });

  test('unpackCrimeCase desempacota JSON (inclusive com cercas markdown) e define culprit', () => {
    const rawJson = `\`\`\`json
${JSON.stringify(STATIC_CASES[0])}
\`\`\``;

    const unpacked = aiService.unpackCrimeCase(rawJson);

    expect(unpacked.title).toBe('O Roubo do Colar da Condessa');
    expect(unpacked.suspects).toHaveLength(5);
    expect(unpacked.culprit.isGuilty).toBe(true);
    expect(unpacked.culprit.name).toBe('Sofia Bianchi');
    expect(unpacked.suspects[0].interrogationHistory.messages).toEqual([]);
    expect(unpacked.sceneImageId).toBe('scene_mansion_gallery');
  });

  test('unpackInterrogationResponse extrai a fala do JSON', () => {
    const answer = aiService.unpackInterrogationResponse(
      '{"type":"resposta","content":"Eu estava no escritório."}',
    );
    expect(answer).toBe('Eu estava no escritório.');
  });

  test('getRandomStaticCase sorteia caso válido do tipo solicitado', () => {
    const crimeCase = getRandomStaticCase('assassinato');
    expect(crimeCase.type).toBe('assassinato');
    expect(crimeCase.suspects).toHaveLength(5);
    expect(crimeCase.culprit.isGuilty).toBe(true);
  });

  test('validateApiKey identifica chave válida, sem quota (429) e inválida (403)', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'ok' }] } }],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Quota exceeded' } }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ error: { message: 'API key not valid' } }),
      } as Response);

    const okResult = await aiService.validateApiKey('key-ok');
    const quotaResult = await aiService.validateApiKey('key-429');
    const invalidResult = await aiService.validateApiKey('key-403');

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(okResult).toEqual({ valid: true, hasQuota: true });
    expect(quotaResult).toEqual({
      valid: true,
      hasQuota: false,
      error: 'Quota exceeded',
    });
    expect(invalidResult).toEqual({
      valid: false,
      hasQuota: false,
      error: 'API key not valid',
    });
  });

  test('rotaciona chaves e atualiza tokens disponíveis ao gerar caso e perguntar', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            { content: { parts: [{ text: JSON.stringify(STATIC_CASES[0]) }] } },
          ],
          usageMetadata: { totalTokenCount: 400 },
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"type":"resposta","content":"Não saí do escritório."}',
                  },
                ],
              },
            },
          ],
          usageMetadata: { totalTokenCount: 150 },
        }),
      } as Response);

    const keys = ['key-1', 'key-2', 'key-3'];
    const gen = await aiService.generateCase(keys, 'furto_arte');
    expect(gen.tokensUsed).toBe(400);
    expect(aiService.getAvailableTokens()).toBe(INITIAL_TOKEN_BUDGET - 400);

    const ask = await aiService.askSuspect(
      keys,
      gen.crimeCase,
      gen.crimeCase.suspects[0],
      'Onde estava?',
    );
    expect(ask.answer).toBe('Não saí do escritório.');
    expect(ask.tokensUsed).toBe(150);
    expect(aiService.getAvailableTokens()).toBe(
      INITIAL_TOKEN_BUDGET - 400 - 150,
    );

    const firstUrl = String(fetchMock.mock.calls[0][0]);
    const secondUrl = String(fetchMock.mock.calls[1][0]);
    expect(firstUrl).not.toBe(secondUrl);
  });

  test('generateCase lança erro quando nenhuma chave é informada', async () => {
    await expect(aiService.generateCase([], 'sequestro')).rejects.toThrow(
      'Nenhuma chave de API configurada.',
    );
  });
});

describe('storageService', () => {
  test('armazena, recupera e limpa caso completo', async () => {
    const crimeCase = getRandomStaticCase('roubo_banco');
    await storageService.saveCase({
      crimeCase,
      status: 'em_andamento',
      availableTokens: 9200,
      spentTokens: 800,
    });

    const loaded = await storageService.getCase();
    expect(loaded).not.toBeNull();
    expect(loaded?.crimeCase.title).toBe(crimeCase.title);
    expect(loaded?.availableTokens).toBe(9200);

    await storageService.clearCase();
    expect(await storageService.getCase()).toBeNull();
  });

  test('persiste e resgata configurações separadamente', async () => {
    await storageService.saveSettings({
      soundSettings: { ...DEFAULT_AUDIO_SETTINGS, muted: true },
      apiKeys: ['k1', 'k2', 'k3'],
    });

    const settings = await storageService.getSettings();
    expect(settings).toEqual({
      soundSettings: { ...DEFAULT_AUDIO_SETTINGS, muted: true },
      apiKeys: ['k1', 'k2', 'k3'],
    });
  });
});
