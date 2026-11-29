import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useGame } from '../context/GameContext';

interface TokenCounterProps {
  style?: StyleProp<ViewStyle>;
}

// Acima disso as bolinhas não cabem, então mostra só os números
const MAX_PIPS = 10;

// Com essa quantidade ou menos, o contador fica em destaque
const LOW_TOKENS = 1;

/**
 * HUD de tokens: quantos ainda restam do total do caso
 * Lê availableTokens e spentTokens do estado do jogo, sem fazer alterações
 */
export default function TokenCounter({ style }: TokenCounterProps) {
  const { availableTokens = 0, spentTokens = 0 } = useGame();
  const total = availableTokens + spentTokens;
  const isLow = availableTokens <= LOW_TOKENS;

  return (
    <View
      style={[styles.container, style]}
      accessible={true}
      accessibilityLabel={`Tokens: ${availableTokens} de ${total}`}
    >
      <Text style={styles.label}>TOKENS</Text>

      {total <= MAX_PIPS && (
        <View style={styles.pips}>
          {Array.from({ length: total }, (_, i) => (
            <View
              key={i}
              style={[
                styles.pip,
                i < availableTokens && styles.pipFull,
                i < availableTokens && isLow && styles.pipLow,
              ]}
            />
          ))}
        </View>
      )}

      <Text style={[styles.count, isLow && styles.countLow]}>
        {availableTokens}/{total}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(224, 224, 224, 0.25)',
    borderRadius: 6,
    backgroundColor: 'rgba(10, 8, 7, 0.78)',
  },
  label: {
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    color: '#AAAAAA',
  },
  pips: {
    flexDirection: 'row',
    gap: 4,
  },
  pip: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  pipFull: {
    backgroundColor: '#E0E0E0',
  },
  pipLow: {
    borderColor: '#EF9A9A',
    backgroundColor: '#EF9A9A',
  },
  count: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  countLow: {
    color: '#EF9A9A',
  },
});
