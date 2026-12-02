import React, { useState } from 'react';
import { BackHandler, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameButton from '../components/GameButton';
import ScreenBackground from '../components/ScreenBackground';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation } from '../navigation';
import { useBackgroundMusic } from '../services/audio';
import { useStaticImage } from '../services/media';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';

export default function HomeScreen({
  navigation: navProp,
}: ScreenProps<'HomeScreen'>) {
  const contextNav = useNavigation();
  const navigation = navProp ?? contextNav;
  const insets = useSafeAreaInsets();
  const { crimeCase, status, startNewCase } = useGame();

  const [isStarting, setIsStarting] = useState(false);

  useBackgroundMusic('main_theme');
  // O detetive ocupa a metade esquerda de home_background; o menu permanece à direita.
  const background = useStaticImage('home_background');
  const logo = useStaticImage('logo');

  const hasSavedGame = status === 'em_andamento' && Boolean(crimeCase);

  const handleContinue = () => {
    if (!hasSavedGame || isStarting) {
      return;
    }
    navigation.navigate('SuspectsScreen');
  };

  const handleNewCase = async () => {
    if (isStarting) {
      return;
    }
    setIsStarting(true);
    try {
      await startNewCase();
      navigation.navigate('BriefingScreen');
    } finally {
      setIsStarting(false);
    }
  };

  const handleSettings = () => {
    if (isStarting) {
      return;
    }
    navigation.navigate('SettingsScreen');
  };

  const handleExit = () => {
    BackHandler.exitApp();
  };

  return (
    <ScreenBackground
      source={background}
      overlayOpacity={0.14}
      style={[
        styles.container,
        {
          paddingRight: Math.max(24, insets.right + 16),
          paddingTop: Math.max(12, insets.top),
          paddingBottom: Math.max(12, insets.bottom),
        },
      ]}
    >
      <View style={styles.menuPanel}>
        <View style={styles.headerContainer}>
          <Image
            source={logo}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="False Alibi"
          />
          <Text style={styles.tagline}>Arquivo Confidencial</Text>
          {hasSavedGame && crimeCase ? (
            <Text style={styles.activeCaseHint} numberOfLines={1}>
              Em aberto: {crimeCase.title}
            </Text>
          ) : null}
        </View>

        <View style={styles.menuContainer}>
          {hasSavedGame && (
            <GameButton
              label="Continuar"
              variant="primary"
              onPress={handleContinue}
              disabled={isStarting}
              style={styles.menuButton}
            />
          )}

          <GameButton
            label="Novo Caso"
            variant={hasSavedGame ? 'secondary' : 'primary'}
            onPress={handleNewCase}
            loading={isStarting}
            loadingLabel="Gerando caso..."
            disabled={isStarting}
            style={styles.menuButton}
          />

          <GameButton
            label="Configurações"
            variant="secondary"
            onPress={handleSettings}
            disabled={isStarting}
            style={styles.menuButton}
          />

          <GameButton
            label="Sair"
            variant="ghost"
            onPress={handleExit}
            disabled={isStarting}
            style={styles.menuButton}
          />
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-end',
    backgroundColor: COLORS.background,
  },
  menuPanel: {
    width: '36%',
    minWidth: 260,
    maxWidth: 340,
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    backgroundColor: 'rgba(12, 12, 13, 0.84)',
    ...SHADOWS.card,
  },
  headerContainer: {
    marginBottom: SPACING.md,
    alignItems: 'center',
    width: '100%',
  },
  logo: {
    width: 204,
    height: 120,
  },
  tagline: {
    fontFamily: FONTS.script,
    fontSize: 20,
    color: COLORS.paper,
    marginTop: -6,
  },
  activeCaseHint: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    letterSpacing: 0.6,
    color: COLORS.crimsonSoft,
    marginTop: 4,
    textAlign: 'center',
  },
  menuContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  menuButton: {
    width: '100%',
  },
});
