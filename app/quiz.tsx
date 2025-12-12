import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    Linking,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

const { width } = Dimensions.get('window');
const API_URL = "https://www.sogetrag.com/api/questionnaire.php";

const QuizScreen = () => {
  const router = useRouter();
  const [allQuestions, setAllQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nextQuizDate, setNextQuizDate] = useState("");
  const [nextQuizTime, setNextQuizTime] = useState("");
  const [completedWithWinnersData, setCompletedWithWinnersData] = useState([]);

  const countdownInterval = useRef(null);
  const pollingInterval = useRef(null);

  const fetchWinnerInfo = async (matricule) => {
    try {
      const response = await fetch(
        `${API_URL}?action=get_user_by_matricule&matricule=${matricule}`
      );
      const data = await response.json();
      return data.success ? data.data : null;
    } catch (err) {
      console.error("Error fetching winner info:", err);
      return null;
    }
  };

  const getInitials = (name) => {
    if (!name) return "?";
    const parts = name.split(" ");
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  const isTimeExpired = (debutDate) => {
    if (!debutDate) return false;
    const debut = new Date(debutDate);
    const now = new Date();
    const elapsed = (now - debut) / 1000;
    const total = 15 * 60;
    return elapsed >= total;
  };

  const calculateProgress = (debutDate) => {
    if (!debutDate) return 0;
    const debut = new Date(debutDate);
    const now = new Date();
    const elapsed = (now - debut) / 1000;
    const total = 15 * 60;
    return Math.min(Math.round((elapsed / total) * 100), 100);
  };

  const formatTimeRemaining = (debutDate) => {
    if (!debutDate) return "15:00";
    const debut = new Date(debutDate);
    const now = new Date();
    const elapsed = (now - debut) / 1000;
    const total = 15 * 60;
    const remaining = Math.max(total - elapsed, 0);
    const minutes = Math.floor(remaining / 60);
    const seconds = Math.floor(remaining % 60);
    return `${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  };

  const fetchQuestionnaires = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const cacheBuster = Math.random().toString(36).substring(2);
      const response = await fetch(`${API_URL}?action=questionnaires&cb=${cacheBuster}`);
      const data = await response.json();
      if (data.success) {
        setAllQuestions(data.data);

        // Récupérer TOUS les quiz terminés avec gagnant
        const completedWithWinners = data.data.filter(
          (q) => q.etat === "Terminé" && q.repondu
        );

        // Reconstruire complètement la liste pour éviter les doublons
        const winnersMap = new Map();
        
        for (const q of completedWithWinners) {
          if (!winnersMap.has(q.id)) {
            const winnerInfo = await fetchWinnerInfo(q.repondu);
            winnersMap.set(q.id, { question: q, winner: winnerInfo });
          }
        }

        // Convertir la Map en tableau (garantit l'unicité par ID)
        setCompletedWithWinnersData(Array.from(winnersMap.values()));

        const upcomingQuestions = data.data
          .filter((q) => q.etat === "En attente" && q.date)
          .sort((a, b) => new Date(a.date) - new Date(b.date));

        if (upcomingQuestions.length > 0) {
          const nextDate = new Date(upcomingQuestions[0].date);
          setNextQuizDate(
            nextDate.toLocaleDateString("fr-FR", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })
          );
          setNextQuizTime(
            nextDate.toLocaleTimeString("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            })
          );
        }
      }
    } catch (err) {
      console.error("Error fetching questionnaires:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchQuestionnaires(false);
    setRefreshing(false);
  };

  const activeQuestions = allQuestions.filter(
    (q) => q.etat === "En cours" && !isTimeExpired(q.debut)
  );

  const completedQuestionsNoWinner = allQuestions.filter(
    (q) =>
      (q.etat === "Terminé" && !q.repondu) ||
      (q.etat === "En cours" && isTimeExpired(q.debut))
  );

  useEffect(() => {
    fetchQuestionnaires(false);

    countdownInterval.current = setInterval(() => {
      setAllQuestions((prev) => [...prev]);
    }, 1000);

    pollingInterval.current = setInterval(() => {
      fetchQuestionnaires(true);
    }, 10000);

    return () => {
      clearInterval(countdownInterval.current);
      clearInterval(pollingInterval.current);
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0A7C58" />
        <ActivityIndicator size="large" color="#0A7C58" />
        <Text style={styles.loadingText}>Chargement du quiz...</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0A7C58" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Quiz Aeemciste</Text>
        <View style={styles.headerRight}>
          <Ionicons name="trophy" size={24} color="#FFD700" />
        </View>
      </View>

      <ScrollView 
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            colors={["#0A7C58"]}
            tintColor="#0A7C58"
          />
        }
      >
        {/* Questions actives */}
        {activeQuestions.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="flash" size={24} color="#F59E0B" />
                <Text style={styles.sectionTitle}>En cours</Text>
              </View>
              <View style={styles.liveBadge}>
                <View style={styles.liveIndicator} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            </View>

            {activeQuestions.map((q) => (
              <View key={q.id} style={[styles.card, styles.activeCard]}>
                <View style={styles.cardHeader}>
                  <View style={styles.questionBadge}>
                    <Text style={styles.questionBadgeText}>Question #{q.id}</Text>
                  </View>
                  <View style={styles.timerBadge}>
                    <Ionicons name="time" size={16} color="#EF4444" />
                    <Text style={styles.timerText}>{formatTimeRemaining(q.debut)}</Text>
                  </View>
                </View>

                <Text style={styles.questionText}>{q.question}</Text>

                <View style={styles.progressContainer}>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${calculateProgress(q.debut)}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.progressText}>
                    {calculateProgress(q.debut)}% écoulé
                  </Text>
                </View>

                <View style={styles.rewardContainer}>
                  <Ionicons name="gift" size={20} color="#F59E0B" />
                  <Text style={styles.rewardText}>{q.gain} FCFA</Text>
                </View>

                <TouchableOpacity
                  style={styles.callButton}
                  onPress={() => Linking.openURL(`tel:${q.contact}`)}
                >
                  <Ionicons name="call" size={20} color="#fff" />
                  <Text style={styles.callButtonText}>Appeler maintenant</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Gagnants */}
        {completedWithWinnersData.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="trophy" size={24} color="#F59E0B" />
                <Text style={styles.sectionTitle}>Gagnants récents</Text>
              </View>
            </View>

            {completedWithWinnersData.map((item) => (
              <View key={item.question.id} style={[styles.card, styles.winnerCardContainer]}>
                <View style={styles.celebrationHeader}>
                  <Text style={styles.celebrationEmoji}>🎉</Text>
                  <Text style={styles.celebrationTitle}>Félicitations !</Text>
                </View>

                <Text style={styles.winnerQuestion}>{item.question.question}</Text>
                
                <View style={styles.answerContainer}>
                  <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                  <Text style={styles.correctAnswer}>{item.question.reponse}</Text>
                </View>

                {item.winner ? (
                  <View style={styles.winnerCard}>
                    <View style={styles.winnerImageContainer}>
                      {item.winner.photo_membre ? (
                        <Image
                          source={{ uri: item.winner.photo_membre }}
                          style={styles.winnerImage}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={styles.initialsContainer}>
                          <Text style={styles.initialsText}>
                            {getInitials(item.winner.nom)}
                          </Text>
                        </View>
                      )}
                      <View style={styles.crownIcon}>
                        <Ionicons name="trophy" size={20} color="#FFD700" />
                      </View>
                    </View>

                    <Text style={styles.winnerName}>
                      {item.winner.nom} {item.winner.prenom}
                    </Text>
                    
                    <View style={styles.winnerDetails}>
                      <View style={styles.winnerDetailItem}>
                        <Ionicons name="card" size={14} color="#6B7280" />
                        <Text style={styles.winnerDetailText}>
                          {item.winner.matricule_gen}
                        </Text>
                      </View>
                      <View style={styles.winnerDetailItem}>
                        <Ionicons name="location" size={14} color="#6B7280" />
                        <Text style={styles.winnerDetailText}>
                          {item.winner.region || "Secrétariat Régional"}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.prizeContainer}>
                      <Ionicons name="gift" size={24} color="#F59E0B" />
                      <Text style={styles.prizeAmount}>{item.question.gain} FCFA</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.loadingWinner}>
                    <ActivityIndicator size="small" color="#0A7C58" />
                    <Text style={styles.loadingWinnerText}>
                      Chargement des informations...
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Questions sans gagnant */}
        {completedQuestionsNoWinner.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Ionicons name="time-outline" size={24} color="#6B7280" />
                <Text style={styles.sectionTitle}>Temps écoulé</Text>
              </View>
            </View>

            {completedQuestionsNoWinner.map((q) => (
              <View key={q.id} style={[styles.card, styles.expiredCard]}>
                <View style={styles.expiredHeader}>
                  <Ionicons name="hourglass" size={24} color="#6B7280" />
                  <Text style={styles.expiredTitle}>Aucun participant</Text>
                </View>

                <Text style={styles.questionText}>{q.question}</Text>

                <View style={styles.answerContainer}>
                  <Ionicons name="information-circle" size={20} color="#3B82F6" />
                  <Text style={styles.correctAnswer}>{q.reponse}</Text>
                </View>

                <View style={styles.noWinnerContainer}>
                  <Text style={styles.noWinnerText}>
                    Récompense non distribuée: {q.gain} FCFA
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Aucune question disponible */}
        {activeQuestions.length === 0 &&
          completedWithWinnersData.length === 0 &&
          completedQuestionsNoWinner.length === 0 && (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}>
                <Ionicons name="calendar-outline" size={64} color="#D1D5DB" />
              </View>
              <Text style={styles.emptyTitle}>Aucun quiz disponible</Text>
              <Text style={styles.emptySubtitle}>
                Le prochain quiz sera bientôt disponible
              </Text>

              {nextQuizDate && (
                <View style={styles.nextQuizCard}>
                  <View style={styles.nextQuizHeader}>
                    <Ionicons name="calendar" size={20} color="#0A7C58" />
                    <Text style={styles.nextQuizLabel}>Prochain quiz</Text>
                  </View>
                  <Text style={styles.nextQuizDate}>{nextQuizDate}</Text>
                  <Text style={styles.nextQuizTime}>{nextQuizTime}</Text>
                </View>
              )}

              <TouchableOpacity 
                style={styles.backToDashboardButton}
                onPress={() => router.back()}
              >
                <Ionicons name="home" size={20} color="#0A7C58" />
                <Text style={styles.backToDashboardText}>
                  Retour au tableau de bord
                </Text>
              </TouchableOpacity>
            </View>
          )}
      </ScrollView>
    </>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
  },
  header: {
    backgroundColor: "#0A7C58",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 48,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  headerRight: {
    width: 40,
    alignItems: "flex-end",
  },
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 100,
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  liveIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },
  liveText: {
    color: "#EF4444",
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  activeCard: {
    backgroundColor: "#FFFBEB",
    borderWidth: 2,
    borderColor: "#FDE68A",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  questionBadge: {
    backgroundColor: "#F59E0B",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  questionBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  timerText: {
    color: "#EF4444",
    fontSize: 16,
    fontWeight: "700",
  },
  questionText: {
    fontSize: 16,
    color: "#111827",
    lineHeight: 24,
    marginBottom: 16,
    fontWeight: "500",
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressBar: {
    height: 8,
    backgroundColor: "#FEF3C7",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#F59E0B",
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: "#92400E",
    textAlign: "right",
  },
  rewardContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginBottom: 16,
  },
  rewardText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#92400E",
  },
  callButton: {
    backgroundColor: "#3B82F6",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  callButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  winnerCardContainer: {
    backgroundColor: "#F0FDF4",
    borderWidth: 2,
    borderColor: "#86EFAC",
  },
  celebrationHeader: {
    alignItems: "center",
    marginBottom: 16,
  },
  celebrationEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  celebrationTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#059669",
  },
  winnerQuestion: {
    fontSize: 15,
    color: "#374151",
    marginBottom: 12,
    textAlign: "center",
  },
  answerContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginBottom: 20,
  },
  correctAnswer: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#1E40AF",
  },
  winnerCard: {
    alignItems: "center",
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#D1FAE5",
  },
  winnerImageContainer: {
    position: "relative",
    marginBottom: 16,
  },
  winnerImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: "#10B981",
  },
  initialsContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "#059669",
  },
  initialsText: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "700",
  },
  crownIcon: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#fff",
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  winnerName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
    textAlign: "center",
  },
  winnerDetails: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  winnerDetailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  winnerDetailText: {
    fontSize: 13,
    color: "#6B7280",
  },
  prizeContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 8,
  },
  prizeAmount: {
    fontSize: 20,
    fontWeight: "700",
    color: "#92400E",
  },
  loadingWinner: {
    alignItems: "center",
    paddingVertical: 20,
  },
  loadingWinnerText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
  expiredCard: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  expiredHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  expiredTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  noWinnerContainer: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  noWinnerText: {
    fontSize: 14,
    color: "#92400E",
    textAlign: "center",
    fontWeight: "500",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 32,
    textAlign: "center",
  },
  nextQuizCard: {
    backgroundColor: "#ECFDF5",
    padding: 24,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#A7F3D0",
    marginBottom: 24,
    width: width - 40,
  },
  nextQuizHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  nextQuizLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#059669",
  },
  nextQuizDate: {
    fontSize: 18,
    fontWeight: "700",
    color: "#047857",
    marginBottom: 4,
    textAlign: "center",
  },
  nextQuizTime: {
    fontSize: 24,
    fontWeight: "700",
    color: "#10B981",
    textAlign: "center",
  },
  backToDashboardButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    borderWidth: 2,
    borderColor: "#0A7C58",
  },
  backToDashboardText: {
    color: "#0A7C58",
    fontSize: 16,
    fontWeight: "600",
  },
});

export default QuizScreen;