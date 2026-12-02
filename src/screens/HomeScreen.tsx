import React, { useState } from 'react';
import { BackHandler, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameButton from '../components/GameButton';
import ScreenBackground from '../components/ScreenBackground';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation } from '../navigation';
import { useBackgroundMusic } from '../services/audio';
import { useStaticImage } from '../services/media';
import { COLORS, FONTS, SPACING } from '../theme';

export default function HomeScreen({
  navigation: navProp,
}: ScreenProps<'HomeScreen'>) {
  const contextNav = useNavigation();
  const navigation = navProp ?? contextNav;
  const insets = useSafeAreaInsets();
  const { crimeCase, status, startNewCase } = useGame();

  const [isStarting, setIsStarting] = useState(false);

  useBackgroundMusic('main_theme');
  // Logo à esquerda (topo) e menu sem bordas centralizado verticalmente à direita.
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
      overlayOpacity={0.28}
      style={[
        styles.container,
        {
          paddingLeft: Math.max(16, insets.left + 10),
          paddingRight: Math.max(36, insets.right + 28),
          paddingTop: Math.max(16, insets.top + 8),
          paddingBottom: Math.max(16, insets.bottom + 8),
        },
      ]}
    >
      <View style={styles.brandColumn}>
        <Image
          source={logo}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="False Alibi"
        />
      </View>

      <View style={styles.menuColumn}>
        <View style={styles.menuContainer}>
          {hasSavedGame && (
            <View style={styles.continueGroup}>
              <GameButton
                label="Continuar"
                variant="ghost"
                onPress={handleContinue}
                disabled={isStarting}
                style={styles.menuButton}
                textStyle={[styles.menuButtonText, styles.continueButtonText]}
              />
              <Text style={styles.activeCaseHint}>● Caso em aberto</Text>
            </View>
          )}

          <GameButton
            label="Novo Caso"
            variant="ghost"
            onPress={handleNewCase}
            loading={isStarting}
            loadingLabel="Gerando caso..."
            disabled={isStarting}
            style={styles.menuButton}
            textStyle={styles.menuButtonText}
          />

          <GameButton
            label="Configurações"
            variant="ghost"
            onPress={handleSettings}
            disabled={isStarting}
            style={styles.menuButton}
            textStyle={styles.menuButtonText}
          />

          <GameButton
            label="Sair"
            variant="ghost"
            onPress={handleExit}
            disabled={isStarting}
            style={styles.menuButton}
            textStyle={styles.menuButtonText}
          />
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'stretch',
    backgroundColor: COLORS.background,
  },
  brandColumn: {
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    maxWidth: '42%',
    paddingTop: SPACING.lg,
  },
  logo: {
    width: 168,
    height: 99,
  },
  continueGroup: {
    alignItems: 'flex-end',
  },
  activeCaseHint: {
    fontFamily: FONTS.stamp,
    fontSize: 9.5,
    letterSpacing: 0.6,
    color: COLORS.crimsonBright,
    marginTop: -4,
    paddingRight: 4,
    textAlign: 'right',
    textShadowColor: COLORS.black,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  menuColumn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  menuContainer: {
    alignItems: 'flex-end',
    gap: SPACING.sm,
  },
  menuButton: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'flex-end',
    shadowOpacity: 0,
    elevation: 0,
  },
  menuButtonText: {
    fontFamily: FONTS.titleBold,
    fontSize: 25,
    letterSpacing: 1.3,
    color: COLORS.white,
    textAlign: 'right',
    textShadowColor: COLORS.black,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  continueButtonText: {
    color: COLORS.crimsonBright,
  },
});
