import { useCallback, useEffect, useRef, useState } from 'react';
import { audioService } from '../audio';
import { VoiceProfile } from '../../types/voice.services.types';
import { voiceService } from './voice.service';

export interface DialogueSpeechController {
  isSpeaking: boolean;
  speak: (text: string, profile: VoiceProfile) => Promise<void>;
  stop: () => void;
}

/**
 * Sincroniza a reprodução de TTS com o fluxo de caixas de diálogo.
 * - Reutiliza exclusivamente `voiceService` (sem segunda instância de TTS).
 * - Controla sessões via `sessionId` para evitar sobreposição ou race conditions.
 * - Interrompe imediatamente ao chamar `stop()` ou desmontar a tela.
 * - Respeita o estado de mute e pausa/retoma a música de fundo com segurança.
 */
export function useDialogueSpeech(): DialogueSpeechController {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const sessionIdRef = useRef(0);
  const mountedRef = useRef(true);
  const musicPausedRef = useRef(false);

  const pauseMusicIfNeeded = useCallback(() => {
    if (audioService.getSettings().muted || musicPausedRef.current) {
      return;
    }
    audioService.pauseBackgroundMusic();
    musicPausedRef.current = true;
  }, []);

  const resumeMusicIfNeeded = useCallback(() => {
    if (!musicPausedRef.current) {
      return;
    }
    musicPausedRef.current = false;
    audioService.resumeBackgroundMusic();
  }, []);

  const stop = useCallback(() => {
    sessionIdRef.current += 1;
    voiceService.stopSpeaking().catch(() => {});
    resumeMusicIfNeeded();
    if (mountedRef.current) {
      setIsSpeaking(false);
    }
  }, [resumeMusicIfNeeded]);

  const speak = useCallback(
    async (text: string, profile: VoiceProfile): Promise<void> => {
      const cleaned = text.trim();
      const sessionId = ++sessionIdRef.current;

      if (!cleaned || audioService.getSettings().muted) {
        voiceService.stopSpeaking().catch(() => {});
        resumeMusicIfNeeded();
        if (mountedRef.current) {
          setIsSpeaking(false);
        }
        return;
      }

      pauseMusicIfNeeded();
      if (mountedRef.current) {
        setIsSpeaking(true);
      }

      try {
        await voiceService.speak(cleaned, profile);
      } catch {
        // Falha de síntese não deve travar o avanço do diálogo
      } finally {
        if (sessionIdRef.current === sessionId) {
          resumeMusicIfNeeded();
          if (mountedRef.current) {
            setIsSpeaking(false);
          }
        }
      }
    },
    [pauseMusicIfNeeded, resumeMusicIfNeeded],
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionIdRef.current += 1;
      voiceService.stopSpeaking().catch(() => {});
      resumeMusicIfNeeded();
    };
  }, [resumeMusicIfNeeded]);

  return { isSpeaking, speak, stop };
}
