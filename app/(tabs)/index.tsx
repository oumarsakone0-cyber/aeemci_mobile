"use client"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { Image } from "expo-image"
import { Link, useRouter } from "expo-router"
import { useCallback, useEffect, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native"

const { width } = Dimensions.get("window")

export default function Dashboard() {
  const router = useRouter()
  const [showMenu, setShowMenu] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [quizCount, setQuizCount] = useState(0)
  const [loadingQuiz, setLoadingQuiz] = useState(true)

  const fetchQuizCount = useCallback(async () => {
    try {
      // Ajouter un cache buster pour éviter le cache
      const cacheBuster = `_=${Date.now()}`
      const response = await fetch(`https://www.sogetrag.com/api/questionnaire.php?action=questionnaires&${cacheBuster}`, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      })
      const data = await response.json()

      console.log("Réponse complète API quiz:", JSON.stringify(data, null, 2))

      if (data.success && data.data) {
        // Vérifier si data.data est un tableau ou un objet avec une propriété length
        let newCount = 0
        if (Array.isArray(data.data)) {
          newCount = data.data.length
        } else if (data.data.total) {
          // Certaines APIs retournent {data: {total: X, items: [...]}}
          newCount = data.data.total
        } else if (data.pagination && data.pagination.total) {
          // L'API retourne la pagination
          newCount = data.pagination.total
        }

        console.log("Quiz Count calculé:", newCount)
        setQuizCount(newCount)
      } else {
        console.log("API quiz sans succès ou data invalide:", data)
        setQuizCount(0)
      }
    } catch (e) {
      console.log("Erreur récupération quiz :", e)
      setQuizCount(0)
    } finally {
      setLoadingQuiz(false)
    }
  }, [])

  // Récupérer l'utilisateur connecté
  useEffect(() => {
    let isMounted = true

    const loadData = async () => {
      if (isMounted) {
        await fetchUser()
        await fetchQuizCount()
      }
    }

    loadData()

    // Vérifier les quiz toutes les 10 secondes
    const interval = setInterval(() => {
      if (isMounted) {
        fetchQuizCount()
      }
    }, 10000)

    return () => {
      isMounted = false
      clearInterval(interval)
      console.log("Dashboard unmounted - interval cleared")
    }
  }, [fetchQuizCount])

  const fetchUser = async () => {
    try {
      const json = await AsyncStorage.getItem("USER_LOGGED")
      if (json) {
        const data = JSON.parse(json)
        setUser(data.infos)
      }
    } catch (e) {
      console.log("Erreur récupération user :", e)
    } finally {
      setLoading(false)
    }
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await fetchUser()
    await fetchQuizCount()
    setRefreshing(false)
  }

  const handleLogout = () => {
    Alert.alert("Déconnexion", "Êtes-vous sûr de vouloir vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Déconnexion",
        style: "destructive",
        onPress: async () => {
          try {
            await AsyncStorage.removeItem("USER_LOGGED")
            setShowMenu(false)
            router.replace("/login")
          } catch (e) {
            console.log("Erreur déconnexion :", e)
          }
        },
      },
    ])
  }

  // Affichage pendant le chargement des infos utilisateur
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0A7C58" />
        <Text style={styles.loadingText}>Chargement de votre profil...</Text>
      </View>
    )
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="person-circle-outline" size={80} color="#ccc" />
        <Text style={styles.errorText}>Aucun utilisateur connecté</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => router.replace("/login")}>
          <Text style={styles.retryButtonText}>Se connecter</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const quickActionsCategories = [
    {
      category: "Général",
      actions: [
        { id: 1, label: "Aeemci Social", icon: "people", color: "#3B82F6", route: "/posts" },
        { id: 3, label: "Chat", icon: "chatbubble-ellipses", color: "#8B5CF6", route: "/chat" },
        { id: 2, label: "Bibliothèque", icon: "library", color: "#F59E0B", route: "/library" },
        { id: 4, label: "Documents", icon: "document-text", color: "#10B981", route: "/other/documents" },
      ],
    },
    {
      category: "Gestion",
      actions: [
        { id: 12, label: "Trésorerie", icon: "cash", color: "#22C55E", route: "/gestion/tresorerie" },
        { id: 11, label: "Mon bureau", icon: "briefcase", color: "#0A7C58", route: "/bureau" },
        { id: 13, label: "Nos matériels", icon: "cube", color: "#6366F1", route: "/gestion/stock" },
        { id: 6, label: "Sous-comité", icon: "people-circle", color: "#06B6D4", route: "/other/sc" },
        { id: 7, label: "Secrétariat", icon: "folder-open", color: "#0EA5E9", route: "/other/sr" },
        { id: 8, label: "Sections", icon: "git-network", color: "#7C3AED", route: "/other/sr" },
      ],
    },
    {
      category: "Rapports",
      actions: [
        { id: 9, label: "Rapport CC", icon: "newspaper", color: "#F43F5E", route: "/other/rapport_cc" },
        { id: 10, label: "Rapport Mandat", icon: "receipt", color: "#EF4444", route: "/other/rapport_mandat" },
      ],
    },
  ]

  const isAdmin = user.je_suis === "CE_CE" || user.je_suis === "SR_SR" || user.je_suis === "SR"

  // Debug logs
  console.log("Debug Quiz Display:", {
    isAdmin,
    loadingQuiz,
    quizCount,
    userRole: user.je_suis,
    shouldShowQuiz: isAdmin && !loadingQuiz && quizCount > 0
  })

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0A7C58" />
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#0A7C58"]} />}
      >
        {/* HEADER PROFIL */}
        <View style={styles.headerContainer}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.avatarContainer}>
                <Image
                  source={{
                    uri: user.photo_membre?.startsWith("http")
                      ? user.photo_membre
                      : "https://randomuser.me/api/portraits/men/32.jpg",
                  }}
                  style={styles.avatar}
                  contentFit="cover"
                />
                <View style={styles.onlineIndicator} />
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user.name || user.nom || "Utilisateur"}
                </Text>
                <View style={styles.badgeContainer}>
                  <View style={styles.badge}>
                    <Ionicons name="shield-checkmark" size={12} color="#059669" />
                    <Text style={styles.badgeText}>
                      {user.je_suis === "CE_CE"
                        ? "CE"
                        : user.je_suis === "SR_SR" || user.je_suis === "SR"
                          ? "SR"
                          : "Membre"}
                    </Text>
                  </View>
                </View>
                <View style={styles.userMetaRow}>
                  <Ionicons name="card" size={12} color="#D1FAE5" />
                  <Text style={styles.userMeta}>{user.matricule_gen || user.matricule}</Text>
                </View>
                <View style={styles.userMetaRow}>
                  <Ionicons name="location" size={12} color="#D1FAE5" />
                  <Text style={styles.userMeta}>{user.region || user.secretariat_debut || "-"}</Text>
                </View>
              </View>
            </View>

            {/* Bouton menu */}
            <TouchableOpacity style={styles.menuButton} onPress={() => setShowMenu(true)}>
              <Ionicons name="ellipsis-vertical" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Statistiques rapides */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>12</Text>
              <Text style={styles.statLabel}>Posts</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>245</Text>
              <Text style={styles.statLabel}>Connexions</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>8</Text>
              <Text style={styles.statLabel}>Contacts</Text>
            </View>
          </View>
        </View>

        {/* MENU DÉROULANT */}
        <Modal visible={showMenu} transparent animationType="fade">
          <TouchableOpacity style={styles.menuOverlay} activeOpacity={1} onPress={() => setShowMenu(false)}>
            <View style={styles.dropdownMenu}>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  setShowMenu(false)
                  router.push("/other/profile")
                }}
              >
                <Ionicons name="person-outline" size={20} color="#0A7C58" />
                <Text style={styles.menuText}>Mon Profil</Text>
              </TouchableOpacity>

              <View style={styles.menuDivider} />

              <TouchableOpacity style={[styles.menuItem, styles.logoutItem]} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={20} color="#EF4444" />
                <Text style={[styles.menuText, styles.logoutText]}>Déconnexion</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        <View style={styles.content}>
          {/* --- QUIZ & INSCRIPTION --- */}
          <View style={styles.section}>
            

            {/* Quiz Aeemciste - Affiché pour tous si des quiz existent */}
            {!loadingQuiz && quizCount > 0 && (
              
              <View style={[styles.actionCard, styles.quizCard]}>
                <Text style={styles.sectionTitle}>Actions spéciales</Text>
                <View style={styles.cardHeader}>
                  <View style={styles.cardIconContainer}>
                    <Ionicons name="trophy" size={28} color="#F59E0B" />
                  </View>
                  <View style={styles.cardTagWrapper}>
                    <Text style={styles.cardTag}>🔥 Populaire</Text>
                  </View>
                </View>
                <Text style={styles.cardTitle}>Quiz Aeemciste</Text>
                <Text style={styles.cardDescription}>
                  Testez vos connaissances et affrontez d&apos;autres participants pour remporter des lots exclusifs !
                </Text>
                <TouchableOpacity style={styles.cardButton} onPress={() => router.push("/quiz")}>
                  <Text style={styles.cardButtonText}>Participer maintenant</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            {/* Inscription CIMA/AG - Seulement pour les admins *
            {isAdmin && (
              <View style={[styles.actionCard, styles.cimaCard]}>
                <View style={styles.cardHeader}>
                  <View style={[styles.cardIconContainer, { backgroundColor: "#DBEAFE" }]}>
                    <Ionicons name="person-add" size={28} color="#3B82F6" />
                  </View>
                  <View style={[styles.cardTagWrapper, { backgroundColor: "#DBEAFE" }]}>
                    <Text style={[styles.cardTag, { color: "#1E40AF" }]}>📝 Inscription</Text>
                  </View>
                </View>
                <Text style={styles.cardTitle}>Inscription CIMA / AG</Text>
                <Text style={styles.cardDescription}>
                  Inscrivez un nouveau membre et complétez les informations nécessaires pour la CIMA/AG.
                </Text>
                <Link href="/cima" asChild>
                  <TouchableOpacity style={[styles.cardButton, { backgroundColor: "#3B82F6" }]}>
                    <Text style={styles.cardButtonText}>Inscrire un membre</Text>
                    <Ionicons name="arrow-forward" size={18} color="#fff" />
                  </TouchableOpacity>
                </Link>
              </View>

               
            )}
            */}
          </View>

          {/* ACTIONS RAPIDES */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Actions rapides</Text>
            <Text style={styles.sectionSubtitle}>Accédez rapidement à vos outils favoris</Text>

            {quickActionsCategories.map((category, index) => (
              <View key={index} style={styles.categoryContainer}>
                <Text style={styles.categoryTitle}>{category.category}</Text>
                <View style={styles.grid}>
                  {category.actions.map((action) => (
                    <Link key={action.id} href={action.route as any} asChild>
                      <TouchableOpacity style={styles.menuItemBox}>
                        <View style={[styles.menuIcon, { backgroundColor: action.color }]}>
                          <Ionicons name={action.icon as any} size={28} color="#fff" />
                        </View>
                        <Text style={styles.menuLabel} numberOfLines={2}>
                          {action.label}
                        </Text>
                      </TouchableOpacity>
                    </Link>
                  ))}
                </View>
              </View>
            ))}
          </View>

          {/* ACTIVITÉS RÉCENTES */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Activités récentes</Text>
              <TouchableOpacity>
                <Text style={styles.seeAllText}>Voir tout</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.activityCard}>
              <View style={styles.activityIcon}>
                <Ionicons name="checkmark-circle" size={24} color="#10B981" />
              </View>
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>Quiz complété</Text>
                <Text style={styles.activityDescription}>Vous avez terminé le quiz avec un score de 85%</Text>
                <Text style={styles.activityTime}>Il y a 2 heures</Text>
              </View>
            </View>

            <View style={styles.activityCard}>
              <View style={styles.activityIcon}>
                <Ionicons name="people" size={24} color="#3B82F6" />
              </View>
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>Nouveau membre ajouté</Text>
                <Text style={styles.activityDescription}>Marie Koné a été inscrite avec succès</Text>
                <Text style={styles.activityTime}>Hier à 14:30</Text>
              </View>
            </View>

            <View style={styles.activityCard}>
              <View style={styles.activityIcon}>
                <Ionicons name="document-text" size={24} color="#F59E0B" />
              </View>
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>Document consulté</Text>
                <Text style={styles.activityDescription}>Statuts de l'AEEMCI 2024</Text>
                <Text style={styles.activityTime}>Il y a 3 jours</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },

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

  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 20,
  },

  retryButton: {
    backgroundColor: "#0A7C58",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },

  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },

  /* HEADER */
  headerContainer: {
    backgroundColor: "#0A7C58",
    paddingBottom: 24,
  },

  header: {
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    flex: 1,
  },

  avatarContainer: {
    position: "relative",
  },

  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: "#fff",
  },

  onlineIndicator: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#10B981",
    borderWidth: 2,
    borderColor: "#fff",
  },

  userInfo: {
    marginLeft: 16,
    flex: 1,
  },

  userName: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 6,
  },

  badgeContainer: {
    marginBottom: 8,
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },

  badgeText: {
    color: "#059669",
    fontSize: 12,
    fontWeight: "700",
  },

  userMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },

  userMeta: {
    color: "#E8FCEA",
    fontSize: 13,
  },

  menuButton: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 8,
  },

  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "rgba(255,255,255,0.15)",
    marginHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    backdropFilter: "blur(10px)",
  },

  statItem: {
    alignItems: "center",
    flex: 1,
  },

  statValue: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 4,
  },

  statLabel: {
    color: "#D1FAE5",
    fontSize: 12,
  },

  statDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 8,
  },

  /* MENU */
  menuOverlay: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "flex-end",
    paddingTop: 56,
    paddingRight: 20,
    backgroundColor: "rgba(0,0,0,0.3)",
  },

  dropdownMenu: {
    width: 220,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 8,
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },

  menuText: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },

  menuDivider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginHorizontal: 16,
  },

  logoutItem: {
    marginTop: 0,
  },

  logoutText: {
    color: "#EF4444",
  },

  content: {
    padding: 20,
  },

  /* SECTIONS */
  section: {
    marginBottom: 32,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },

  sectionSubtitle: {
    color: "#6B7280",
    fontSize: 14,
    marginBottom: 16,
  },

  seeAllText: {
    color: "#0A7C58",
    fontSize: 14,
    fontWeight: "600",
  },

  /* --- ACTION CARDS --- */
  actionCard: {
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

  quizCard: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },

  cimaCard: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  cardIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
  },

  cardTagWrapper: {
    backgroundColor: "#FEF3C7",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },

  cardTag: {
    color: "#B45309",
    fontWeight: "700",
    fontSize: 12,
  },

  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },

  cardDescription: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 16,
    lineHeight: 20,
  },

  cardButton: {
    backgroundColor: "#F59E0B",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  cardButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },

  categoryContainer: {
    marginBottom: 24,
  },

  categoryTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0A7C58",
    marginBottom: 12,
    marginLeft: 4,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  menuItemBox: {
    width: (width - 48 - 24) / 3, // width - (padding horizontal total) - (2 gaps) / 3 éléments
    alignItems: "center",
    backgroundColor: "#fff",
    paddingVertical: 18,
    paddingHorizontal: 6,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },

  menuIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  menuLabel: {
    textAlign: "center",
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    lineHeight: 16,
  },

  /* ACTIVITÉS RÉCENTES */
  activityCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },

  activityIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  activityContent: {
    flex: 1,
  },

  activityTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },

  activityDescription: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 6,
    lineHeight: 18,
  },

  activityTime: {
    fontSize: 12,
    color: "#9CA3AF",
  },
})
