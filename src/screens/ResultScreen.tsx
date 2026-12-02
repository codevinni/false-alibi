import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameButton from '../components/GameButton';
import SuspectAvatar from '../components/SuspectAvatar';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation, useRoute } from '../navigation';
import { INITIAL_TOKEN_BUDGET } from '../services/ai';
import {
  useBackgroundMusic,
  useSoundEffectOnMount,
} from '../services/audio';
import { useStaticImage, useSuspectAvatar } from '../services/media';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';

function formatElapsedTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getRemainingSanityPercent(availableTokens: number): number {
  if (availableTokens <= 0) {
    return 0;
  }
  const percent = Math.floor((availableTokens / INITIAL_TOKEN_BUDGET) * 100);
  return Math.min(100, Math.max(1, percent));
}

export default function ResultScreen({
  navigation: navProp,
  route: routeProp,
}: ScreenProps<'ResultScreen'>) {
  const contextNav = useNavigation();
  const contextRoute = useRoute<'ResultScreen'>();
  const navigation = navProp ?? contextNav;
  const route = routeProp ?? contextRoute;

  const {
    crimeCase,
    status,
    availableTokens,
    elapsedTime,
    clearCase,
    startNewCase,
  } = useGame();

  const [isBusy, setIsBusy] = useState<'home' | 'new_case' | null>(null);

  const isVictory =
    status === 'vitoria' ||
    (status !== 'derrota' && route?.params?.result === 'victory');

  // Para a música para destacar o efeito de vitória/derrota
  useBackgroundMusic(null);
  // Atraso para não encavalar com o som de acusação da tela anterior
  useSoundEffectOnMount(isVictory ? 'victory' : 'defeat', 700);

  const accusedSuspectId =
    route?.params?.accusedSuspectId ?? route?.params?.accusedSuspect?.id;
  const accusedSuspect = crimeCase?.suspects.find(
    s => s.id === accusedSuspectId,
  );
  const outOfTokensDefeat =
    !isVictory && !accusedSuspect && (availableTokens ?? 0) <= 0;

  const banner = useStaticImage(isVictory ? 'victory_banner' : 'defeat_banner');
  const accusedAvatar = useSuspectAvatar(
    accusedSuspect ?? crimeCase?.culprit,
    crimeCase,
  );

  const titleText = isVictory ? 'CASO SOLUCIONADO!' : 'DERROTA!';

  const remainingSanity = getRemainingSanityPercent(availableTokens ?? 0);

  // Um único feedback objetivo, sem duplicar títulos ou mensagens genéricas
  const feedbackText = useMemo(() => {
    const solution = crimeCase?.summarySolution?.trim();
    if (solution) {
      if (outOfTokensDefeat) {
        return `Sua sanidade se esgotou antes da acusação final. ${solution}`;
      }
      return solution;
    }

    if (isVictory) {
      return 'Você reuniu as contradições e desmascarou o verdadeiro culpado.';
    }
    if (outOfTokensDefeat) {
      return 'Sua sanidade se esgotou antes da acusação final e o culpado escapou.';
    }
    return 'As evidências não bateram e o verdadeiro culpado escapou.';
  }, [crimeCase?.summarySolution, isVictory, outOfTokensDefeat]);

  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bannerSize = useMemo(() => {
    const asset = Image.resolveAssetSource(banner);
    const aspect =
      asset?.width && asset?.height ? asset.width / asset.height : 2.2;
    const width = Math.max(screenWidth, screenHeight * aspect);
    return { width: Math.round(width), height: Math.round(width / aspect) };
  }, [banner, screenWidth, screenHeight]);

  const handleReturnToHome = async () => {
    if (isBusy) {
      return;
    }
    setIsBusy('home');
    try {
      await clearCase();
      navigation.reset('HomeScreen');
    } finally {
      setIsBusy(null);
    }
  };

  const handlePlayAnotherCase = async () => {
    if (isBusy) {
      return;
    }
    setIsBusy('new_case');
    try {
      await startNewCase();
      navigation.reset('BriefingScreen');
    } finally {
      setIsBusy(null);
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={banner}
        resizeMode="cover"
        style={[
          styles.banner,
          bannerSize,
          {
            left: (screenWidth - bannerSize.width) / 2,
            top: (screenHeight - bannerSize.height) / 2,
          },
        ]}
        accessibilityIgnoresInvertColors={true}
      />

      {/* Metade direita: resultado limpo, feedback único e ações */}
      <View
        style={[
          styles.panel,
          {
            paddingTop: 14 + insets.top,
            paddingBottom: 14 + insets.bottom,
            marginRight: insets.right,
          },
        ]}
      >
        <View
          style={styles.iconRow}
          accessible={true}
          accessibilityLabel={`${titleText}. ${feedbackText}`}
        >
          <View
            style={[
              styles.iconLine,
              isVictory ? styles.iconLineVictory : styles.iconLineDefeat,
            ]}
          />
          <View
            style={[
              styles.iconCircle,
              isVictory ? styles.iconCircleVictory : styles.iconCircleDefeat,
            ]}
          >
            <Text
              style={[
                styles.iconText,
                isVictory ? styles.iconTextVictory : styles.iconTextDefeat,
              ]}
            >
              {isVictory ? '✓' : '✕'}
            </Text>
          </View>
          <View
            style={[
              styles.iconLine,
              isVictory ? styles.iconLineVictory : styles.iconLineDefeat,
            ]}
          />
        </View>

        <Text
          style={[
            styles.title,
            isVictory ? styles.titleVictory : styles.titleDefeat,
          ]}
        >
          {titleText}
        </Text>

        <View
          style={[
            styles.feedbackCard,
            isVictory ? styles.feedbackCardVictory : styles.feedbackCardDefeat,
          ]}
        >
          {accusedSuspect ? (
            <View style={styles.accusedRow}>
              <SuspectAvatar
                source={accusedAvatar}
                name={accusedSuspect.name}
                size={28}
              />
              <Text style={styles.accusedText} numberOfLines={1}>
                Acusado: {accusedSuspect.name}
              </Text>
            </View>
          ) : null}

          <ScrollView
            style={styles.feedbackScroll}
            showsVerticalScrollIndicator={true}
          >
            <Text style={styles.feedbackText}>{feedbackText}</Text>
          </ScrollView>
        </View>

        <Text style={styles.metaText}>
          TEMPO {formatElapsedTime(elapsedTime)} • SANIDADE {remainingSanity}%
        </Text>

        <View style={styles.actionsRow}>
          <GameButton
            label="Voltar ao início"
            variant="secondary"
            compact={true}
            loading={isBusy === 'home'}
            loadingLabel="Saindo..."
            disabled={Boolean(isBusy)}
            onPress={handleReturnToHome}
            style={styles.actionButton}
          />

          <GameButton
            label="Julgar outro crime"
            variant="primary"
            compact={true}
            loading={isBusy === 'new_case'}
            loadingLabel="Gerando..."
            disabled={Boolean(isBusy)}
            onPress={handlePlayAnotherCase}
            style={styles.actionButton}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#040A0E',
  },
  banner: {
    position: 'absolute',
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '54%',
    right: '3%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconLine: {
    width: 48,
    height: 2,
  },
  iconLineVictory: {
    backgroundColor: COLORS.paper,
  },
  iconLineDefeat: {
    backgroundColor: COLORS.crimsonBright,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.subtle,
  },
  iconCircleVictory: {
    backgroundColor: COLORS.paper,
  },
  iconCircleDefeat: {
    backgroundColor: COLORS.crimson,
  },
  iconText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  iconTextVictory: {
    color: COLORS.obsidian,
  },
  iconTextDefeat: {
    color: COLORS.white,
  },
  title: {
    fontFamily: FONTS.titleBold,
    fontSize: 22,
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  titleVictory: {
    color: COLORS.paper,
  },
  titleDefeat: {
    color: COLORS.crimsonSoft,
  },
  feedbackCard: {
    alignSelf: 'stretch',
    flexShrink: 1,
    minHeight: 74,
    maxHeight: 142,
    borderLeftWidth: 3,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(12, 12, 13, 0.88)',
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
    gap: SPACING.xs + 2,
    ...SHADOWS.card,
  },
  feedbackCardVictory: {
    borderLeftColor: COLORS.paper,
  },
  feedbackCardDefeat: {
    borderLeftColor: COLORS.crimson,
  },
  accusedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  accusedText: {
    flexShrink: 1,
    fontFamily: FONTS.titleBold,
    fontSize: 12,
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  feedbackScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  feedbackText: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.silver,
  },
  metaText: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    color: COLORS.ash,
    letterSpacing: 0.8,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    width: '100%',
    marginTop: 2,
  },
  actionButton: {
    flex: 1,
  },
});
