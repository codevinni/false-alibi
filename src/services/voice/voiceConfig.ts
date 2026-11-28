/*
 * Configurações da voz dos suspeitos
 */

import { SuspectGender, SuspectPersonality } from '../../types/suspect.types';

// Valores neutros de tom e velocidade
export const BASE_PITCH = 1.0;
export const BASE_RATE = 1.12;

// Limites aceitos pela biblioteca de TTS (Android)
export const LIMITS = {
  pitch: { min: 0.8, max: 1.6 },
  rate: { min: 0.6, max: 1.5 },
};

// Ajuste de tom por gênero, usado só sem voz do catálogo (a voz do catálogo já tem o gênero)
export const GENDER_PITCH: Record<SuspectGender, number> = {
  feminino: 0.1,
  masculino: -0.10,
};

// Jovens: voz mais aguda e rápida
export const YOUNG = { maxAge: 18, pitch: 0.2, rate: 0.1 };

// Idosos: voz mais grave, lenta e com pausas mais longas
export const ELDER = { minAge: 60, pitch: -0.1, rate: -0.15, pauseFactor: 1.2 };

interface PersonalityVoice {
  pitch: number;            // Soma ao tom base
  rate: number;             // Soma à velocidade base
  volume: number;           // Volume da voz (0 a 1)
  pauseMs: number;          // Pausa entre frases (ritmo de fala)
}

export const PERSONALITY_VOICE: Record<SuspectPersonality, PersonalityVoice> = {
  calmo:      { pitch: -0.08, rate: -0.12, volume: 0.85, pauseMs: 200 },
  nervoso:    { pitch:  0.18, rate:  0.15, volume: 0.8,  pauseMs: 100 },
  arrogante:  { pitch: -0.18, rate: -0.04, volume: 0.95, pauseMs: 380 },
  sarcastico: { pitch:  0.05, rate: -0.08, volume: 0.9,  pauseMs: 320 },
  defensivo:  { pitch:  0.10, rate:  0.08, volume: 0.9,  pauseMs: 140 },
};

// Voz aprovada para os suspeitos, com a correção do seu timbre natural
export interface CatalogVoice {
  key: string;          // Trecho do identificador da voz no aparelho, sem o sufixo -local/-network
  gender: SuspectGender;
  pitchOffset: number;
  rateOffset: number;
}

// Voz do catálogo encontrada no aparelho
export type InstalledVoice = CatalogVoice & { identifier: string };

/**
 * Vozes aprovadas no teste de audição
 * Cada voz aumenta a diferença entre os suspeitos
 * Com uma só voz por gênero, a distinção vem apenas do tom, velocidade e ritmo
 */
export const VOICE_CATALOG: CatalogVoice[] = [
  // Voz masculina com timbre adulto, neutro, boa dicção
  { key: 'ptd-local', gender: 'masculino', pitchOffset: -0.05, rateOffset: 0.05 },
  // Voz feminina com timbre adulto, neutro, boa dicção
  { key: 'pte-local', gender: 'feminino', pitchOffset: -0.08, rateOffset: 0.05 },
];

// Variação máxima da impressão digital (derivada do id) em torno do perfil
export const FINGERPRINT = { pitch: 0.04, rate: 0.04, pauseMs: 40 };

// Menor diferença de tom OU velocidade percebida como outra pessoa
export const MIN_VOICE_DISTANCE = 0.09;

// Deslocamentos testados, em ordem, para afastar vozes parecidas demais
export const SEPARATION_STEPS = [0.09, 0.18];
