import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameButton from '../components/GameButton';
import ScreenBackground from '../components/ScreenBackground';
import ScreenHeader from '../components/ScreenHeader';
import SuspectAvatar from '../components/SuspectAvatar';
import { useGame } from '../context/GameContext';
import { ScreenProps, useNavigation, useRoute } from '../navigation';
import { useStaticImage, useSuspectAvatar } from '../services/media';
import { COLORS, FONTS, RADII, SHADOWS, SPACING } from '../theme';

export default function HistoryScreen({
  navigation: navProp,
  route: routeProp,
}: ScreenProps<'HistoryScreen'>) {
  const contextNav = useNavigation();
  const contextRoute = useRoute<'HistoryScreen'>();
  const navigation = navProp ?? contextNav;
  const route = routeProp ?? contextRoute;
  const insets = useSafeAreaInsets();

  const { crimeCase } = useGame();

  const targetSuspectId =
    route?.params?.suspectId ?? route?.params?.suspect?.id;
  const suspect = crimeCase?.suspects.find(s => s.id === targetSuspectId);

  const messages = suspect?.interrogationHistory?.messages ?? [];
  const avatar = useSuspectAvatar(suspect, crimeCase);
  const background = useStaticImage('interrogation_room');

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('SuspectsScreen');
    }
  };

  if (!suspect) {
    return (
      <ScreenBackground
        source={background}
        overlayOpacity={0.74}
        style={styles.emptyContainer}
      >
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Histórico indisponível</Text>
          <Text style={styles.emptyText}>
            Não foi possível localizar o suspeito no caso atual.
          </Text>
          <GameButton
            label="↩ Voltar"
            variant="secondary"
            compact={true}
            onPress={handleGoBack}
          />
        </View>
      </ScreenBackground>
    );
  }

  const questionCount = messages.filter(m => m.type === 'pergunta').length;
  const subtitle =
    questionCount === 0
      ? 'SEM REGISTROS'
      : questionCount === 1
        ? '1 PERGUNTA REGISTRADA'
        : `${questionCount} PERGUNTAS REGISTRADAS`;

  return (
    <ScreenBackground
      source={background}
      overlayOpacity={0.68}
      style={[
        styles.container,
        {
          paddingLeft: Math.max(SPACING.lg, insets.left),
          paddingRight: Math.max(SPACING.lg, insets.right),
          paddingTop: Math.max(SPACING.md, insets.top),
          paddingBottom: Math.max(SPACING.md, insets.bottom),
        },
      ]}
    >
      <View style={styles.layoutRow}>
        {/* Coluna esquerda: transcrição cronológica do interrogatório */}
        <View style={styles.historyPanel}>
          <ScreenHeader title="Histórico" subtitle={subtitle} />
          <View style={styles.divider} />

          {messages.length === 0 ? (
            <View style={styles.emptyHistoryBox}>
              <Text style={styles.emptyText}>
                Não existem registros de interrogatório disponíveis para este
                suspeito.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.messagesScroll}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={true}
            >
              {messages.map((message, index) => {
                const isQuestion = message.type === 'pergunta';
                return (
                  <View
                    key={`${index}-${message.type}`}
                    style={[
                      styles.timelineItem,
                      !isQuestion && styles.answerItem,
                    ]}
                  >
                    <View
                      style={[
                        styles.timelineDot,
                        !isQuestion && styles.timelineDotAnswer,
                      ]}
                    />
                    <View
                      style={[
                        styles.messageBox,
                        isQuestion
                          ? styles.questionBox
                          : styles.answerBox,
                      ]}
                    >
                      <Text
                        style={[
                          styles.messageLabel,
                          !isQuestion && styles.answerLabel,
                        ]}
                      >
                        {isQuestion ? 'PERGUNTA • DETETIVE' : `RESPOSTA • ${suspect.name.toUpperCase()}`}
                      </Text>
                      <Text style={styles.messageContent}>
                        {message.content}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Coluna direita: Voltar + ficha do suspeito */}
        <View style={styles.sidebar}>
          <GameButton
            label="↩ Voltar"
            variant="ghost"
            compact={true}
            onPress={handleGoBack}
          />

          <View style={styles.suspectDossierCard}>
            <View style={styles.avatarBackdrop}>
              <SuspectAvatar source={avatar} name={suspect.name} size={118} />
            </View>
            <Text style={styles.suspectName} numberOfLines={2}>
              {suspect.name}
            </Text>
            <Text style={styles.suspectMeta}>
              {suspect.age} ANOS • {suspect.personality.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyCard: {
    maxWidth: 420,
    width: '100%',
    borderRadius: RADII.lg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    backgroundColor: COLORS.surfaceTranslucent,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
    ...SHADOWS.card,
  },
  emptyTitle: {
    fontFamily: FONTS.titleBold,
    fontSize: 20,
    color: COLORS.white,
    textAlign: 'center',
  },
  layoutRow: {
    flex: 1,
    width: '100%',
    maxWidth: 800,
    flexDirection: 'row',
    gap: SPACING.lg,
  },
  historyPanel: {
    flex: 1.75,
    borderRadius: RADII.lg,
    backgroundColor: 'rgba(12, 12, 13, 0.88)',
    padding: SPACING.lg,
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
  },
  emptyHistoryBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  emptyText: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    color: COLORS.ash,
    textAlign: 'center',
    lineHeight: 20,
  },
  messagesScroll: {
    flex: 1,
    width: '100%',
  },
  messagesContent: {
    gap: 10,
    paddingVertical: 6,
    borderLeftWidth: 1.5,
    borderLeftColor: COLORS.divider,
    paddingLeft: SPACING.md,
    marginLeft: SPACING.xs,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  answerItem: {
    marginLeft: SPACING.md,
  },
  timelineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.silver,
    marginTop: 12,
  },
  timelineDotAnswer: {
    backgroundColor: COLORS.crimson,
  },
  messageBox: {
    flex: 1,
    borderRadius: RADII.sm,
    padding: 10,
    gap: 4,
    borderLeftWidth: 2,
  },
  questionBox: {
    backgroundColor: COLORS.surface,
    borderLeftColor: COLORS.silver,
  },
  answerBox: {
    backgroundColor: COLORS.crimsonSubtle,
    borderLeftColor: COLORS.crimson,
  },
  messageLabel: {
    fontFamily: FONTS.stamp,
    fontSize: 10,
    letterSpacing: 0.8,
    color: COLORS.paper,
  },
  answerLabel: {
    color: COLORS.crimsonSoft,
  },
  messageContent: {
    fontFamily: FONTS.body,
    fontSize: 13,
    color: COLORS.silver,
    lineHeight: 19,
  },
  sidebar: {
    flex: 0.88,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  suspectDossierCard: {
    width: '100%',
    flex: 1,
    maxHeight: 235,
    borderRadius: RADII.lg,
    borderTopWidth: 2,
    borderTopColor: COLORS.crimson,
    backgroundColor: 'rgba(18, 18, 21, 0.90)',
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...SHADOWS.card,
  },
  avatarBackdrop: {
    padding: 4,
    borderRadius: RADII.md,
    backgroundColor: COLORS.obsidian,
  },
  suspectName: {
    fontFamily: FONTS.titleBold,
    fontSize: 15,
    color: COLORS.white,
    textAlign: 'center',
    marginTop: 2,
  },
  suspectMeta: {
    fontFamily: FONTS.stamp,
    fontSize: 9,
    letterSpacing: 0.8,
    color: COLORS.ash,
    textAlign: 'center',
  },
});
