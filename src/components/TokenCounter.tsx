import React, { useEffect, useRef } from 'react';
import {
  Animated,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useGame } from '../context/GameContext';
import { INITIAL_TOKEN_BUDGET } from '../services/ai';

interface TokenCounterProps {
  style?: StyleProp<ViewStyle>;
}

// Mesmas cores dos carimbos e textos da tela de resultado
const RED = '#B3202E';
const RED_TEXT = '#E06B73';
const PAPER = '#EDE7DC';

// Com essa porcentagem ou menos, o contador fica em alerta (vermelho)
const LOW_PERCENT = 10;

// Duração da animação da barra quando os tokens diminuem
const BAR_ANIMATION_MS = 600;

/**
 * Porcentagem de tokens restantes em relação ao orçamento inicial (100%)
 * Só mostra 0% quando os tokens acabam de fato, e 100% só antes do primeiro gasto
 */
function getRemainingPercent(availableTokens: number): number {
  if (availableTokens <= 0) {
    return 0;
  }
  const percent = Math.floor((availableTokens / INITIAL_TOKEN_BUDGET) * 100);
  return Math.min(100, Math.max(1, percent));
}

/**
 * HUD de tokens: barra que esvazia conforme os tokens são gastos,
 * com a porcentagem restante logo abaixo
 * Lê availableTokens do estado do jogo, sem fazer alterações
 */
export default function TokenCounter({ style }: TokenCounterProps) {
  const { availableTokens = 0 } = useGame();
  const percent = getRemainingPercent(availableTokens);
  const isLow = percent <= LOW_PERCENT;

  const fill = useRef(new Animated.Value(percent)).current;

  useEffect(() => {
    Animated.timing(fill, {
      toValue: percent,
      duration: BAR_ANIMATION_MS,
      // largura não pode ser animada pelo driver nativo
      useNativeDriver: false,
    }).start();
  }, [fill, percent]);

  const fillWidth = fill.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[styles.container, style]}
      accessible={true}
      accessibilityLabel={`Tokens restantes: ${percent}%`}
    >
      <View style={[styles.track, isLow && styles.trackLow]}>
        <Animated.View
          style={[styles.fill, isLow && styles.fillLow, { width: fillWidth }]}
        >
          {/* Faixa clara no topo, dá volume ao preenchimento */}
          <View style={styles.fillShine} />
        </Animated.View>
      </View>

      <Text style={[styles.percent, isLow && styles.percentLow]}>
        TOKENS: {percent}%
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 4,
  },
  // Trilho escuro com borda, como os painéis do jogo
  track: {
    width: 132,
    height: 14,
    padding: 3,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(237, 231, 220, 0.3)',
    backgroundColor: 'rgba(10, 8, 7, 0.85)',
  },
  trackLow: {
    borderColor: RED,
  },
  fill: {
    height: '100%',
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: PAPER,
  },
  fillLow: {
    backgroundColor: RED,
  },
  fillShine: {
    height: '45%',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  percent: {
    fontFamily: 'monospace',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1,
    color: PAPER,
    // Legível sobre qualquer parte do fundo
    textShadowColor: '#000000',
    textShadowRadius: 4,
  },
  percentLow: {
    color: RED_TEXT,
  },
});
