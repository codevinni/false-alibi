import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameButton from '../components/GameButton';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation } from '../navigation';
import {
  useBackgroundMusic,
  useSoundEffectOnMount,
} from '../services/audio';
import { useCrimeSceneImage } from '../services/media';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';
import { CaseType } from '../types';

const CASE_TYPE_LABELS: Record<CaseType, string> = {
  assassinato: 'HOMICÍDIO',
  roubo_banco: 'ROUBO A BANCO',
  sequestro: 'SEQUESTRO',
  furto_arte: 'FURTO DE ARTE',
};

export default function BriefingScreen({
  navigation: navProp,
}: ScreenProps<'BriefingScreen'>) {
  const contextNav = useNavigation();
  const navigation = navProp ?? contextNav;
  const insets = useSafeAreaInsets();

  const { crimeCase } = useGame();

  useBackgroundMusic('investigation');
  useSoundEffectOnMount(crimeCase ? 'new_case' : null);
  const sceneImage = useCrimeSceneImage(crimeCase);

  const handleAdvance = () => {
    navigation.navigate('SuspectsScreen');
  };

  const handleBackToMenu = () => {
    navigation.reset('HomeScreen');
  };

  if (!crimeCase) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyCard}>
          <Text style={styles.caseTypeStamp}>ARQUIVO INDISPONÍVEL</Text>
          <Text style={styles.title}>Nenhum caso ativo</Text>
          <Text style={styles.description}>
            Inicie um novo caso no menu principal para começar a investigação.
          </Text>
          <GameButton
            label="Voltar ao início"
            variant="primary"
            onPress={handleBackToMenu}
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.root,
        {
          paddingLeft: Math.max(SPACING.xl, insets.left + SPACING.md),
          paddingRight: Math.max(SPACING.xl, insets.right + SPACING.md),
          paddingTop: Math.max(SPACING.lg, insets.top + SPACING.sm),
          paddingBottom: Math.max(SPACING.lg, insets.bottom + SPACING.sm),
        },
      ]}
    >
      <View style={styles.splitContainer}>
        {/* Área independente da imagem representativa do caso */}
        <View style={styles.mediaColumn}>
          <View style={styles.imageCard}>
            <Image
              source={sceneImage}
              style={styles.sceneImage}
              resizeMode="cover"
              accessibilityLabel={`Cena do crime: ${crimeCase.title}`}
            />
          </View>
          <Text style={styles.imageCaption}>
            EVIDÊNCIA FOTOGRÁFICA • CENA DO CRIME
          </Text>
        </View>

        {/* Área independente do resumo do crime */}
        <View style={styles.summaryColumn}>
          <Text style={styles.caseTypeStamp}>
            DOSSIÊ • {CASE_TYPE_LABELS[crimeCase.type] ?? crimeCase.type}
          </Text>
          <Text style={styles.title} numberOfLines={2}>
            {crimeCase.title}
          </Text>

          <View style={styles.divider} />

          <ScrollView
            style={styles.descriptionScroll}
            contentContainerStyle={styles.descriptionContent}
            showsVerticalScrollIndicator={true}
          >
            <Text style={styles.description}>{crimeCase.description}</Text>
          </ScrollView>

          <View style={styles.footerContainer}>
            <GameButton
              label="Avançar ›"
              variant="primary"
              onPress={handleAdvance}
              style={styles.advanceButton}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    justifyContent: 'center',
    alignItems: 'center',
  },
  splitContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 880,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xl,
  },
  mediaColumn: {
    flex: 1.05,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  imageCard: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: RADII.lg,
    overflow: 'hidden',
    backgroundColor: COLORS.charcoal,
    ...SHADOWS.card,
  },
  sceneImage: {
    width: '100%',
    height: '100%',
  },
  imageCaption: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    letterSpacing: 1.1,
    color: COLORS.ash,
    textAlign: 'center',
  },
  summaryColumn: {
    flex: 1.15,
    maxHeight: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    padding: SPACING.lg,
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  caseTypeStamp: {
    fontFamily: FONTS.stamp,
    fontSize: 11,
    letterSpacing: 1.2,
    color: COLORS.crimsonSoft,
  },
  title: {
    fontFamily: FONTS.titleBold,
    fontSize: 21,
    color: COLORS.white,
    letterSpacing: 0.6,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 2,
  },
  descriptionScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  descriptionContent: {
    paddingVertical: 4,
  },
  description: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 21,
    color: COLORS.silver,
  },
  footerContainer: {
    width: '100%',
    alignItems: 'flex-end',
    marginTop: SPACING.xs,
  },
  advanceButton: {
    minWidth: 168,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.obsidian,
    padding: SPACING.xl,
  },
  emptyCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADII.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    backgroundColor: COLORS.surface,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
    ...SHADOWS.card,
  },
});
