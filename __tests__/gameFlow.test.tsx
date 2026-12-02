import React from 'react';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AudioSettingsPanel from '../src/components/AudioSettingsPanel';
import { GameProvider, useGame } from '../src/context/GameContext';
import { AppNavigator } from '../src/navigation';
import { aiService } from '../src/services/ai';
import { audioService } from '../src/services/audio';
import { storageService } from '../src/services/storage';
import { voiceService } from '../src/services/voice';
import { Game } from '../src/types';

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

describe('Fluxo centralizado do False Alibi (sem mocks nas telas)', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.spyOn(audioService, 'playBackgroundMusic').mockImplementation(() => {});
    jest.spyOn(audioService, 'stopBackgroundMusic').mockImplementation(() => {});
    jest.spyOn(audioService, 'playSoundEffect').mockImplementation(() => {});
    await storageService.clearCase();
  });

  test('inicia novo caso, persiste, reabre com Continuar, pergunta por texto e áudio, consulta histórico, acusa e encerra', async () => {
    const askSpy = jest
      .spyOn(aiService, 'askSuspect')
      .mockResolvedValueOnce({
        answer: 'Eu estava na sala de reuniões o tempo todo.',
        tokensUsed: 120,
      })
      .mockResolvedValueOnce({
        answer: 'Não ouvi nenhum barulho no corredor.',
        tokensUsed: 110,
      });

    jest
      .spyOn(voiceService, 'listen')
      .mockResolvedValueOnce('Você ouviu algum barulho no corredor?');

    // 1. Monta app zerado e inicia um novo caso pela HomeScreen
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <AppNavigator />
        </GameProvider>,
      );
    });

    // Não deve exibir "Continuar" sem caso salvo
    expect(hasText(renderer.root, 'Continuar')).toBe(false);
    expect(hasText(renderer.root, 'Novo Caso')).toBe(true);

    // Toca em "Novo Caso" -> gera, persiste e vai ao Briefing
    await act(async () => {
      await findButtonByText(renderer.root, 'Novo Caso').props.onPress();
    });

    const savedAfterStart = await storageService.getCase();
    expect(savedAfterStart).not.toBeNull();
    expect(savedAfterStart?.status).toBe('em_andamento');
    expect(savedAfterStart?.elapsedTime).toBe(0);
    expect(hasText(renderer.root, savedAfterStart!.crimeCase.title)).toBe(true);

    // 2. Simula fechar e reabrir o app com caso salvo (incluindo elapsedTime)
    await act(async () => {
      renderer.unmount();
    });

    await storageService.saveCase({
      ...savedAfterStart!,
      elapsedTime: 42,
    });

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <AppNavigator />
        </GameProvider>,
      );
    });

    // 3. Home deve exibir "Continuar" e retomar sem gerar outro caso
    expect(hasText(renderer.root, 'Continuar')).toBe(true);
    await act(async () => {
      findButtonByText(renderer.root, 'Continuar').props.onPress();
    });

    expect(hasText(renderer.root, 'Quadro de Suspeitos')).toBe(true);
    const firstSuspect = savedAfterStart!.crimeCase.suspects[0];
    expect(hasText(renderer.root, firstSuspect.name)).toBe(true);

    // Abre o interrogatório do primeiro suspeito
    const interrogateButtons = renderer.root
      .findAllByType(TouchableOpacity)
      .filter(btn =>
        btn.findAllByType(Text).some(t => t.props.children === 'Interrogar'),
      );
    await act(async () => {
      interrogateButtons[0].props.onPress();
    });

    // 4. Pergunta por TEXTO -> exibe primeiro turno do Detetive, depois avança para o Suspeito
    const input = renderer.root.findByType(TextInput);
    await act(async () => {
      input.props.onChangeText('Onde você estava na hora do crime?');
    });
    await act(async () => {
      await findButtonByText(renderer.root, 'Enviar').props.onPress();
    });

    expect(askSpy).toHaveBeenCalledTimes(1);
    expect(hasText(renderer.root, 'Onde você estava na hora do crime?')).toBe(
      true,
    );
    expect(
      hasText(renderer.root, 'Eu estava na sala de reuniões o tempo todo.'),
    ).toBe(false);

    // Avança para o turno do Suspeito
    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });
    expect(
      hasText(renderer.root, 'Eu estava na sala de reuniões o tempo todo.'),
    ).toBe(true);

    // Volta ao modo de pergunta
    await act(async () => {
      findButtonByText(renderer.root, 'Perguntar mais ›').props.onPress();
    });

    // 5. Pergunta por ÁUDIO (STT -> preenche input -> confirma em Enviar -> mesmo askSuspect)
    await act(async () => {
      await findButtonByText(renderer.root, '🎙 Falar').props.onPress();
    });
    expect(renderer.root.findByType(TextInput).props.value).toBe(
      'Você ouviu algum barulho no corredor?',
    );
    await act(async () => {
      await findButtonByText(renderer.root, 'Enviar').props.onPress();
    });

    expect(askSpy).toHaveBeenCalledTimes(2);
    // Avança do turno do Detetive para a resposta do Suspeito
    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });
    expect(
      hasText(renderer.root, 'Não ouvi nenhum barulho no corredor.'),
    ).toBe(true);

    // Volta ao quadro de suspeitos
    await act(async () => {
      findButtonByText(renderer.root, '↩ Voltar').props.onPress();
    });

    // 6. Consulta Histórico atualizado do primeiro suspeito
    const historyButtons = renderer.root
      .findAllByType(TouchableOpacity)
      .filter(btn =>
        btn.findAllByType(Text).some(t => t.props.children === 'Histórico'),
      );
    await act(async () => {
      historyButtons[0].props.onPress();
    });

    expect(hasText(renderer.root, 'Onde você estava na hora do crime?')).toBe(
      true,
    );
    expect(
      hasText(renderer.root, 'Você ouviu algum barulho no corredor?'),
    ).toBe(true);
    expect(
      hasText(renderer.root, 'Não ouvi nenhum barulho no corredor.'),
    ).toBe(true);

    // Volta ao quadro de suspeitos
    await act(async () => {
      findButtonByText(renderer.root, '↩ Voltar').props.onPress();
    });

    // 7. Acusa o verdadeiro culpado via estado central
    const culpritIndex = savedAfterStart!.crimeCase.suspects.findIndex(
      s => s.id === savedAfterStart!.crimeCase.culprit.id,
    );
    const accuseButtons = renderer.root
      .findAllByType(TouchableOpacity)
      .filter(btn =>
        btn.findAllByType(Text).some(t => t.props.children === 'Acusar'),
      );

    await act(async () => {
      await accuseButtons[culpritIndex].props.onPress();
    });

    expect(hasText(renderer.root, 'CASO SOLUCIONADO!')).toBe(true);
    const savedAfterAccuse = await storageService.getCase();
    expect(savedAfterAccuse?.status).toBe('vitoria');

    // 8. Encerra e retorna ao menu via clearCase()
    await act(async () => {
      await findButtonByText(renderer.root, 'Voltar ao início').props.onPress();
    });

    expect(await storageService.getCase()).toBeNull();
    expect(hasText(renderer.root, 'Continuar')).toBe(false);
    expect(hasText(renderer.root, 'Novo Caso')).toBe(true);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('elapsedTime conta apenas em andamento, para ao finalizar e restaura com compatibilidade', async () => {
    jest.useFakeTimers();
    let latestGame!: Game;

    function Observer() {
      latestGame = useGame();
      return null;
    }

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <Observer />
        </GameProvider>,
      );
    });

    expect(latestGame.elapsedTime).toBe(0);

    await act(async () => {
      await latestGame.startNewCase();
    });

    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(latestGame.elapsedTime).toBe(3);

    await act(async () => {
      await latestGame.accuseSuspect(latestGame.crimeCase!.culprit.id);
    });

    // Após encerrar, o contador deve parar
    act(() => {
      jest.advanceTimersByTime(4000);
    });
    expect(latestGame.elapsedTime).toBe(3);

    await act(async () => {
      await latestGame.clearCase();
    });
    expect(latestGame.elapsedTime).toBe(0);

    await act(async () => {
      renderer.unmount();
    });
    jest.useRealTimers();
  });

  test('AudioSettingsPanel persiste alterações imediatamente via updateSettings', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <AudioSettingsPanel />
        </GameProvider>,
      );
    });

    const muteButton = findButtonByText(renderer.root, 'Som ligado');
    await act(async () => {
      muteButton.props.onPress();
    });

    const saved = await storageService.getSettings();
    expect(saved?.soundSettings.muted).toBe(true);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('navega às configurações, abre Revisar caso, acusa inocente (Derrota) e inicia novo caso via Julgar outro crime', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <GameProvider>
          <AppNavigator />
        </GameProvider>,
      );
    });

    // Abre Configurações a partir do menu e volta
    await act(async () => {
      findButtonByText(renderer.root, 'Configurações').props.onPress();
    });
    expect(hasText(renderer.root, 'Chaves de API')).toBe(true);

    await act(async () => {
      findButtonByText(renderer.root, '↩ Voltar').props.onPress();
    });
    expect(hasText(renderer.root, 'Novo Caso')).toBe(true);

    // Inicia caso -> Briefing -> Quadro de Suspeitos
    await act(async () => {
      await findButtonByText(renderer.root, 'Novo Caso').props.onPress();
    });
    const firstCase = (await storageService.getCase())!.crimeCase;
    expect(hasText(renderer.root, firstCase.title)).toBe(true);
    expect(hasText(renderer.root, firstCase.description)).toBe(true);

    await act(async () => {
      findButtonByText(renderer.root, 'Avançar ›').props.onPress();
    });
    expect(hasText(renderer.root, 'Quadro de Suspeitos')).toBe(true);

    // Abre modal Revisar caso e fecha
    await act(async () => {
      findButtonByText(renderer.root, 'Revisar caso').props.onPress();
    });
    expect(hasText(renderer.root, 'CASO EM INVESTIGAÇÃO')).toBe(true);
    await act(async () => {
      findButtonByText(renderer.root, '↩ Voltar').props.onPress();
    });

    // Acusa um suspeito INOCENTE -> Derrota
    const innocentIndex = firstCase.suspects.findIndex(
      s => s.id !== firstCase.culprit.id,
    );
    const accuseButtons = renderer.root
      .findAllByType(TouchableOpacity)
      .filter(btn =>
        btn.findAllByType(Text).some(t => t.props.children === 'Acusar'),
      );

    await act(async () => {
      await accuseButtons[innocentIndex].props.onPress();
    });

    expect(hasText(renderer.root, 'DERROTA!')).toBe(true);
    expect(hasText(renderer.root, firstCase.summarySolution)).toBe(true);
    expect((await storageService.getCase())?.status).toBe('derrota');

    // Clica em "Julgar outro crime" -> gera novo caso limpo e vai ao Briefing
    await act(async () => {
      await findButtonByText(
        renderer.root,
        'Julgar outro crime',
      ).props.onPress();
    });

    const nextSaved = await storageService.getCase();
    expect(nextSaved).not.toBeNull();
    expect(nextSaved?.status).toBe('em_andamento');
    expect(nextSaved?.spentTokens).toBe(0);
    expect(nextSaved?.elapsedTime).toBe(0);
    expect(hasText(renderer.root, nextSaved!.crimeCase.title)).toBe(true);

    await act(async () => {
      renderer.unmount();
    });
  });
});
