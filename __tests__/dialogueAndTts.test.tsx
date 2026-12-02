import React from 'react';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { GameProvider, useGame } from '../src/context/GameContext';
import InterrogationScreen from '../src/screens/InterrogationScreen';
import { aiService } from '../src/services/ai';
import { audioService } from '../src/services/audio';
import { storageService } from '../src/services/storage';
import { voiceService } from '../src/services/voice';
import { Game } from '../src/types';
import { paginateDialogue } from '../src/utils/dialoguePagination';

jest.setTimeout(15000);

function findButtonByText(
  root: ReactTestRenderer.ReactTestInstance,
  label: string,
) {
  const buttons = root.findAllByType(TouchableOpacity);
  const found = buttons.find(btn =>
    btn
      .findAllByType(Text)
      .some(textNode => textNode.props.children === label),
  );
  if (!found) {
    throw new Error(`Botão "${label}" não encontrado.`);
  }
  return found;
}

function hasText(root: ReactTestRenderer.ReactTestInstance, expected: string) {
  return root.findAllByType(Text).some(node => {
    const raw = node.props.children;
    if (Array.isArray(raw)) {
      return raw.join('').includes(expected);
    }
    return String(raw ?? '').includes(expected);
  });
}

describe('paginateDialogue', () => {
  test('mantém textos curtos em uma única página e divide textos longos por frases', () => {
    expect(paginateDialogue('   ')).toEqual([]);
    expect(paginateDialogue('Eu estava na sala.')).toEqual([
      'Eu estava na sala.',
    ]);

    const longText =
      'Primeira frase longa com detalhes importantes sobre a noite do crime na mansão. ' +
      'Segunda frase explicando quem estava no corredor perto da galeria às 22h. ' +
      'Terceira frase concluindo o depoimento com um álibi suspeito.';
    const pages = paginateDialogue(longText, 110);
    expect(pages.length).toBeGreaterThan(1);
    pages.forEach(page => expect(page.length).toBeLessThanOrEqual(110));
  });
});

describe('Fluxo de diálogo, turnos e interrupção imediata de TTS', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.spyOn(audioService, 'playBackgroundMusic').mockImplementation(() => {});
    jest.spyOn(audioService, 'stopBackgroundMusic').mockImplementation(() => {});
    jest.spyOn(audioService, 'pauseBackgroundMusic').mockImplementation(() => {});
    jest
      .spyOn(audioService, 'resumeBackgroundMusic')
      .mockImplementation(() => {});
    jest.spyOn(audioService, 'playSoundEffect').mockImplementation(() => {});
    jest.spyOn(audioService, 'getSettings').mockReturnValue({
      masterVolume: 1,
      musicVolume: 0.5,
      sfxVolume: 0.8,
      muted: false,
    });
    await storageService.clearCase();
  });

  test('não avança automaticamente após TTS, interrompe TTS ao avançar e suporta resposta longa/rápida', async () => {
    const speakSpy = jest
      .spyOn(voiceService, 'speak')
      .mockResolvedValue(undefined);
    const stopSpy = jest
      .spyOn(voiceService, 'stopSpeaking')
      .mockResolvedValue(undefined);

    const longReply =
      'Eu fiquei no escritório durante toda a queda de energia revisando os contratos da família Vance. ' +
      'Não saí em nenhum momento porque a tempestade estava forte demais lá fora. ' +
      'Se alguém abriu o cofre naquela noite, certamente não fui eu, detetive.';

    jest.spyOn(aiService, 'askSuspect').mockResolvedValueOnce({
      answer: longReply,
      tokensUsed: 150,
    });

    let gameRef!: Game;
    function Harness({ suspectIndex }: { suspectIndex: number }) {
      gameRef = useGame();
      const suspect = gameRef.crimeCase?.suspects[suspectIndex];
      if (!suspect) {
        return null;
      }
      return (
        <InterrogationScreen
          route={{
            name: 'InterrogationScreen',
            params: { suspectId: suspect.id },
          }}
        />
      );
    }

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <Harness suspectIndex={0} />
        </GameProvider>,
      );
    });

    await act(async () => {
      await gameRef.startNewCase();
    });

    // Envia pergunta -> entra no turno do Detetive sem disparar TTS
    await act(async () => {
      renderer.root
        .findByType(TextInput)
        .props.onChangeText('Onde você estava durante o apagão?');
    });
    await act(async () => {
      await findButtonByText(renderer.root, 'Enviar').props.onPress();
    });

    expect(hasText(renderer.root, 'DETETIVE')).toBe(true);
    expect(hasText(renderer.root, 'Onde você estava durante o apagão?')).toBe(
      true,
    );
    // Não pode exibir a resposta simultaneamente nem reproduzir áudio para a fala do Detetive
    expect(hasText(renderer.root, 'escritório')).toBe(false);
    expect(speakSpy).not.toHaveBeenCalled();

    const stopsBeforeAdvance = stopSpy.mock.calls.length;

    // Jogador clica em Avançar -> interrompe TTS e passa para o 1º bloco da resposta do suspeito
    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });

    expect(stopSpy.mock.calls.length).toBeGreaterThan(stopsBeforeAdvance);
    expect(hasText(renderer.root, 'escritório')).toBe(true);

    const expectedPages = paginateDialogue(longReply);
    expect(expectedPages.length).toBeGreaterThan(1);
    expect(speakSpy).toHaveBeenLastCalledWith(
      expectedPages[0],
      expect.objectContaining({ id: gameRef.crimeCase!.suspects[0].id }),
    );

    // Avanço rápido para a segunda página -> interrompe novamente e lê a página 2
    const stopsBeforePage2 = stopSpy.mock.calls.length;
    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });

    expect(stopSpy.mock.calls.length).toBeGreaterThan(stopsBeforePage2);
    expect(speakSpy).toHaveBeenLastCalledWith(
      expectedPages[1],
      expect.objectContaining({ id: gameRef.crimeCase!.suspects[0].id }),
    );

    // Troca de suspeito durante diálogo -> interrompe TTS e reseta para modo de entrada
    const stopsBeforeSwitch = stopSpy.mock.calls.length;
    await act(async () => {
      renderer.update(
        <GameProvider>
          <Harness suspectIndex={1} />
        </GameProvider>,
      );
    });

    expect(stopSpy.mock.calls.length).toBeGreaterThan(stopsBeforeSwitch);
    expect(hasText(renderer.root, gameRef.crimeCase!.suspects[1].name)).toBe(
      true,
    );

    // Desmontar a tela interrompe TTS
    const stopsBeforeUnmount = stopSpy.mock.calls.length;
    await act(async () => {
      renderer.unmount();
    });
    expect(stopSpy.mock.calls.length).toBeGreaterThan(stopsBeforeUnmount);
  });

  test('trata resposta demorada (waiting_reply) e transita para fala do suspeito ao resolver', async () => {
    jest.spyOn(voiceService, 'speak').mockResolvedValue(undefined);
    jest.spyOn(voiceService, 'stopSpeaking').mockResolvedValue(undefined);

    let resolveReply!: (value: { answer: string; tokensUsed: number }) => void;
    jest.spyOn(aiService, 'askSuspect').mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveReply = resolve;
        }),
    );

    let gameRef!: Game;
    function Harness() {
      gameRef = useGame();
      const suspect = gameRef.crimeCase?.suspects[0];
      if (!suspect) {
        return null;
      }
      return (
        <InterrogationScreen
          route={{
            name: 'InterrogationScreen',
            params: { suspectId: suspect.id },
          }}
        />
      );
    }

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <Harness />
        </GameProvider>,
      );
    });
    await act(async () => {
      await gameRef.startNewCase();
    });

    await act(async () => {
      renderer.root
        .findByType(TextInput)
        .props.onChangeText('Você viu alguém sair da galeria?');
    });
    await act(async () => {
      findButtonByText(renderer.root, 'Enviar').props.onPress();
    });

    // Jogador avança antes da resposta da IA chegar -> entra em "está pensando..."
    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });
    expect(hasText(renderer.root, 'está pensando...')).toBe(true);

    // Resposta demorada finalmente chega -> exibe a fala do suspeito
    await act(async () => {
      resolveReply({
        answer: 'Apenas ouvi passos apressados no corredor.',
        tokensUsed: 90,
      });
    });

    expect(
      hasText(renderer.root, 'Apenas ouvi passos apressados no corredor.'),
    ).toBe(true);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('converte erros técnicos na resposta do suspeito em mensagem coerente com o jogo', async () => {
    jest.spyOn(voiceService, 'speak').mockResolvedValue(undefined);
    jest.spyOn(voiceService, 'stopSpeaking').mockResolvedValue(undefined);
    jest
      .spyOn(aiService, 'askSuspect')
      .mockRejectedValueOnce(new Error('Erro HTTP 429 na API Gemini.'));

    let gameRef!: Game;
    function Harness() {
      gameRef = useGame();
      const suspect = gameRef.crimeCase?.suspects[0];
      if (!suspect) {
        return null;
      }
      return (
        <InterrogationScreen
          route={{
            name: 'InterrogationScreen',
            params: { suspectId: suspect.id },
          }}
        />
      );
    }

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <Harness />
        </GameProvider>,
      );
    });
    await act(async () => {
      await gameRef.startNewCase();
    });

    await act(async () => {
      renderer.root
        .findByType(TextInput)
        .props.onChangeText('Por que você mentiu sobre o horário?');
    });
    await act(async () => {
      await findButtonByText(renderer.root, 'Enviar').props.onPress();
    });
    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });

    expect(hasText(renderer.root, 'Erro HTTP 429')).toBe(false);
    expect(hasText(renderer.root, 'API Gemini')).toBe(false);
    expect(hasText(renderer.root, 'interferência na sala de interrogatório')).toBe(
      true,
    );

    await act(async () => {
      renderer.unmount();
    });
  });
});
