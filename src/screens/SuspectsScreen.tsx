import React, { useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameButton from '../components/GameButton';
import ScreenBackground from '../components/ScreenBackground';
import ScreenHeader from '../components/ScreenHeader';
import SuspectAvatar from '../components/SuspectAvatar';
import TokenCounter from '../components/TokenCounter';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation } from '../navigation';
import { useBackgroundMusic, useSoundHandler } from '../services/audio';
import {
  useCaseAvatars,
  useCrimeSceneImage,
  useStaticImage,
} from '../services/media';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';
import { Suspect } from '../types';

const SCREEN_PADDING_RATIO = 0.06;
const CARD_GAP = 10;
const MIN_CARD_WIDTH = 114;
const MAX_CARD_WIDTH = 154;

export default function SuspectsScreen({
  navigation: navProp,
}: ScreenProps<'SuspectsScreen'>) {
  const contextNav = useNavigation();
  const navigation = navProp ?? contextNav;
  const insets = useSafeAreaInsets();
  const withSound = useSoundHandler();

  const { crimeCase, availableTokens = 0, accuseSuspect } = useGame();

  useBackgroundMusic('investigation');

  const [isReviewModalVisible, setIsReviewModalVisible] =
    useState<boolean>(false);
  const [isAccusing, setIsAccusing] = useState<boolean>(false);

  const getAvatar = useCaseAvatars(crimeCase);
  const background = useStaticImage('suspects_background');
  const sceneImage = useCrimeSceneImage(crimeCase);

  const { width: screenWidth } = useWindowDimensions();
  const suspectCount = Math.max(crimeCase?.suspects.length ?? 1, 1);
  const rowWidth = screenWidth * (1 - 2 * SCREEN_PADDING_RATIO);
  const cardWidth = Math.max(
    MIN_CARD_WIDTH,
    Math.min(
      MAX_CARD_WIDTH,
      (rowWidth - CARD_GAP * (suspectCount - 1)) / suspectCount,
    ),
  );
  const avatarSize = Math.round(Math.min(82, cardWidth - 26));
  const outOfTokens = availableTokens <= 0;

  const handleInterrogate = (suspect: Suspect) => {
    navigation.navigate('InterrogationScreen', {
      suspectId: suspect.id,
    });
  };

  const handleHistory = (suspect: Suspect) => {
    navigation.navigate('HistoryScreen', {
      suspectId: suspect.id,
    });
  };

  const handleAccuse = async (suspect: Suspect) => {
    if (isAccusing) {
      return;
    }
    setIsAccusing(true);
    try {
      await accuseSuspect(suspect.id);
      navigation.navigate('ResultScreen', {
        accusedSuspectId: suspect.id,
      });
    } finally {
      setIsAccusing(false);
    }
  };

  if (!crimeCase) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Nenhum caso em andamento</Text>
        <GameButton
          label="Voltar ao início"
          variant="primary"
          onPress={() => navigation.reset('HomeScreen')}
        />
      </View>
    );
  }

  return (
    <ScreenBackground
      source={background}
      overlayOpacity={0.16}
      style={[
        styles.container,
        {
          paddingLeft: Math.max(screenWidth * SCREEN_PADDING_RATIO, insets.left),
          paddingRight: Math.max(
            screenWidth * SCREEN_PADDING_RATIO,
            insets.right,
          ),
          paddingTop: Math.max(12, insets.top),
          paddingBottom: Math.max(10, insets.bottom),
        },
      ]}
    >
      <ScreenHeader
        title="Quadro de Suspeitos"
        style={styles.header}
        rightContent={
          <View style={styles.headerActions}>
            <TokenCounter />
            <GameButton
              label="Revisar caso"
              variant="secondary"
              compact={true}
              onPress={() => setIsReviewModalVisible(true)}
            />
          </View>
        }
      />

      <ScrollView
        horizontal={true}
        style={styles.suspectsScroll}
        contentContainerStyle={styles.suspectsRow}
        showsHorizontalScrollIndicator={false}
      >
        {crimeCase.suspects.map(suspect => {
          const messageCount =
            suspect.interrogationHistory?.messages?.length ?? 0;
          const isInterrogated = messageCount > 0;

          return (
            <View
              key={suspect.id}
              style={[
                styles.suspectCard,
                isInterrogated && styles.suspectCardInterrogated,
                { width: cardWidth },
              ]}
            >
              <View style={styles.portraitArea}>
                <SuspectAvatar
                  source={getAvatar(suspect)}
                  name={suspect.name}
                  size={avatarSize}
                />
                {isInterrogated ? (
                  <View style={styles.interrogatedBadge}>
                    <Text style={styles.interrogatedBadgeText}>OUVIDO</Text>
                  </View>
                ) : null}
              </View>

              <Text
                style={styles.suspectName}
                numberOfLines={1}
                adjustsFontSizeToFit={true}
                minimumFontScale={0.75}
              >
                {suspect.name}
              </Text>

              <View style={styles.cardButtonsContainer}>
                <TouchableOpacity
                  style={[
                    styles.cardButton,
                    outOfTokens && styles.cardButtonSubtle,
                  ]}
                  {...withSound(() => handleInterrogate(suspect))}
                  disabled={isAccusing}
                  accessibilityRole="button"
                >
                  <Text style={styles.cardButtonText}>Interrogar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.cardButton,
                    !isInterrogated && styles.cardButtonSubtle,
                  ]}
                  {...withSound(() => handleHistory(suspect))}
                  disabled={isAccusing}
                  accessibilityRole="button"
                >
                  <Text style={styles.cardButtonText}>Histórico</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.accuseButton,
                    isAccusing && styles.cardButtonSubtle,
                  ]}
                  {...withSound(() => handleAccuse(suspect), 'accusation')}
                  disabled={isAccusing}
                  accessibilityRole="button"
                >
                  <Text style={styles.accuseButtonText}>Acusar</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal
        visible={isReviewModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsReviewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalLeft}>
              <Text style={styles.modalStamp}>CASO EM INVESTIGAÇÃO</Text>
              <Text style={styles.modalTitle}>{crimeCase.title}</Text>
              <View style={styles.modalDivider} />
              <Text style={styles.modalSubtitle}>DESCRIÇÃO</Text>
              <ScrollView
                style={styles.modalDescriptionScroll}
                showsVerticalScrollIndicator={true}
              >
                <Text style={styles.modalDescription}>
                  {crimeCase.description}
                </Text>
              </ScrollView>
            </View>

            <View style={styles.modalRight}>
              <GameButton
                label="↩ Voltar"
                variant="ghost"
                compact={true}
                onPress={() => setIsReviewModalVisible(false)}
              />

              <View style={styles.sceneFrame}>
                <Image
                  source={sceneImage}
                  style={styles.sceneImage}
                  resizeMode="cover"
                  accessibilityLabel={`Cena do crime: ${crimeCase.title}`}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.xl,
  },
  emptyTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 20,
    color: COLORS.white,
  },
  header: {
    marginBottom: SPACING.sm,
    paddingLeft: '9%',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  suspectsScroll: {
    flex: 1,
    width: '100%',
  },
  suspectsRow: {
    flexGrow: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: CARD_GAP,
    paddingVertical: 4,
  },
  suspectCard: {
    borderRadius: RADII.md,
    backgroundColor: 'rgba(18, 18, 21, 0.90)',
    padding: 10,
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 2,
    borderTopColor: 'transparent',
    ...SHADOWS.card,
  },
  suspectCardInterrogated: {
    borderTopColor: COLORS.crimson,
  },
  portraitArea: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  interrogatedBadge: {
    position: 'absolute',
    bottom: -2,
    backgroundColor: COLORS.crimson,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.pill,
  },
  interrogatedBadgeText: {
    fontFamily: FONTS.stamp,
    fontSize: 8,
    letterSpacing: 0.8,
    color: COLORS.white,
  },
  suspectName: {
    alignSelf: 'stretch',
    fontFamily: FONTS.titleBold,
    fontSize: 13,
    color: COLORS.white,
    textAlign: 'center',
    marginTop: 2,
  },
  cardButtonsContainer: {
    width: '100%',
    gap: 5,
  },
  cardButton: {
    width: '100%',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
  },
  cardButtonSubtle: {
    opacity: 0.55,
  },
  cardButtonText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: COLORS.white,
  },
  accuseButton: {
    width: '100%',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.crimsonTint,
  },
  accuseButtonText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: COLORS.crimsonSoft,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalContent: {
    width: '100%',
    maxWidth: 700,
    maxHeight: '92%',
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    backgroundColor: COLORS.obsidian,
    padding: SPACING.lg,
    gap: SPACING.lg,
    ...SHADOWS.card,
  },
  modalLeft: {
    flex: 1.25,
    gap: SPACING.xs,
  },
  modalRight: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  modalStamp: {
    fontFamily: FONTS.stamp,
    fontSize: 11,
    letterSpacing: 1.2,
    color: COLORS.crimsonSoft,
  },
  modalTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 19,
    color: COLORS.white,
  },
  modalDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 2,
  },
  modalSubtitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: COLORS.paper,
  },
  modalDescriptionScroll: {
    flex: 1,
    maxHeight: 180,
  },
  modalDescription: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.silver,
  },
  sceneFrame: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: RADII.md,
    overflow: 'hidden',
    backgroundColor: COLORS.charcoal,
    ...SHADOWS.subtle,
  },
  sceneImage: {
    width: '100%',
    height: '100%',
  },
});
