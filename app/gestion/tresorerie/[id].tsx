"use client"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useEffect, useState } from "react"
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    FlatList,
    Modal,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"

const { width } = Dimensions.get("window")
const API_BASE_URL = "https://sogetrag.com/apistage/tresorerie.php"

interface Mouvement {
  id: number
  type_mouvement: "entree" | "sortie"
  montant: number
  libelle: string
  categorie?: string
  date_mouvement: string
  notes?: string
  created_by: string
  created_at: string
  updated_by?: string
  updated_at?: string
}

interface Stats {
  total_entree: number
  total_sortie: number
  entree_semaine: number
  entree_mois: number
  sortie_mois: number
  solde: number
}

interface TresorerieDetails {
  id: number
  libelle_organe: string
  organe: string
  mandat_debut: string
  mandat_fin: string
  matricule_president: string
  user_droit: "lecture" | "ecriture"
}

interface AccessRequest {
  id: number
  tresorerie_id: number
  matricule_membre: string
  droit: string
  statut: string
  demande_at: string
  libelle_organe: string
  organe: string
}

export default function TresorerieDetailsScreen() {
  const { id } = useLocalSearchParams()
  const router = useRouter()
  const tresorerieId = id as string

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [tresorerie, setTresorerie] = useState<TresorerieDetails | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [mouvements, setMouvements] = useState<Mouvement[]>([])
  const [userMatricule, setUserMatricule] = useState("")
  const [userDroit, setUserDroit] = useState<"lecture" | "ecriture">("lecture")
  const [refreshKey, setRefreshKey] = useState(0)

  // Filtres
  const [filterType, setFilterType] = useState<"tous" | "entree" | "sortie">("tous")
  const [searchText, setSearchText] = useState("")
  const [dateDebut, setDateDebut] = useState("")
  const [dateFin, setDateFin] = useState("")

  // Modales
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [filterModalVisible, setFilterModalVisible] = useState(false)
  const [selectedMouvement, setSelectedMouvement] = useState<Mouvement | null>(null)

  const [accessRequestsModalVisible, setAccessRequestsModalVisible] = useState(false)
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([])
  const [loadingRequests, setLoadingRequests] = useState(false)
  const [respondingRequestId, setRespondingRequestId] = useState<number | null>(null)
  const [selectedDroit, setSelectedDroit] = useState<"lecture" | "ecriture">("lecture")
  const [droitModalVisible, setDroitModalVisible] = useState(false)
  const [pendingRequest, setPendingRequest] = useState<AccessRequest | null>(null)
  const [isPresident, setIsPresident] = useState(false)

  // Formulaire
  const [formType, setFormType] = useState<"entree" | "sortie">("entree")
  const [formMontant, setFormMontant] = useState("")
  const [formLibelle, setFormLibelle] = useState("")
  const [formCategorie, setFormCategorie] = useState("")
  const [formDate, setFormDate] = useState("")
  const [formNotes, setFormNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    loadUserData()
  }, [])

  useEffect(() => {
    if (userMatricule) {
      loadData()
    }
  }, [userMatricule, refreshKey])

  const loadUserData = async () => {
    try {
      const json = await AsyncStorage.getItem("USER_LOGGED")
      if (json) {
        const data = JSON.parse(json)
        const matricule = data.infos.matricule_gen || data.infos.matricule
        setUserMatricule(matricule)
      }
    } catch (error) {
      console.error("Erreur chargement données utilisateur:", error)
    }
  }

  const loadData = async () => {
    try {
      await Promise.all([fetchTresorerieDetails(), fetchStats(), fetchMouvements()])
    } catch (error) {
      console.error("Erreur chargement données:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const fetchTresorerieDetails = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_tresorerie_details&tresorerie_id=${tresorerieId}&matricule=${userMatricule}&t=${Date.now()}&r=${Math.random()}&k=${refreshKey}`
      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success && data.tresorerie) {
        setTresorerie(data.tresorerie)
        setUserDroit(data.tresorerie.user_droit || "lecture")
        setIsPresident(data.tresorerie.matricule_president === userMatricule)
      }
    } catch (error) {
      console.error("Erreur détails:", error)
    }
  }

  const fetchStats = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_stats&tresorerie_id=${tresorerieId}&matricule=${userMatricule}&t=${Date.now()}&r=${Math.random()}&k=${refreshKey}`
      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success && data.stats) {
        setStats(data.stats)
      }
    } catch (error) {
      console.error("Erreur stats:", error)
    }
  }

  const fetchMouvements = async () => {
    try {
      let url = `${API_BASE_URL}?action=get_mouvements&tresorerie_id=${tresorerieId}&matricule=${userMatricule}&t=${Date.now()}&r=${Math.random()}&k=${refreshKey}`
      if (filterType !== "tous") {
        url += `&type_mouvement=${filterType}`
      }
      if (dateDebut) url += `&date_debut=${dateDebut}`
      if (dateFin) url += `&date_fin=${dateFin}`

      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success) {
        setMouvements(data.mouvements || [])
        if (data.user_droit) {
          setUserDroit(data.user_droit)
        }
      }
    } catch (error) {
      console.error("Erreur mouvements:", error)
    }
  }

  const fetchAccessRequests = async () => {
    if (!isPresident) return

    setLoadingRequests(true)
    try {
      const url = `${API_BASE_URL}?action=get_access_requests&matricule_president=${userMatricule}&t=${Date.now()}&r=${Math.random()}`
      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success) {
        const requestsForThisTresorerie = (data.requests || []).filter(
          (req: AccessRequest) => req.tresorerie_id === Number.parseInt(tresorerieId),
        )
        setAccessRequests(requestsForThisTresorerie)
      }
    } catch (error) {
      console.error("Erreur chargement demandes:", error)
    } finally {
      setLoadingRequests(false)
    }
  }

  const openAccessRequestsModal = () => {
    fetchAccessRequests()
    setAccessRequestsModalVisible(true)
  }

  const handleApproveRequest = (request: AccessRequest) => {
    setPendingRequest(request)
    setSelectedDroit("lecture")
    setDroitModalVisible(true)
  }

  const confirmApproval = async () => {
    if (!pendingRequest) return

    setRespondingRequestId(pendingRequest.id)
    try {
      const response = await fetch(`${API_BASE_URL}?action=respond_access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_id: pendingRequest.id,
          statut: "accepte",
          droit: selectedDroit,
        }),
      })
      const data = await response.json()
      if (data.success) {
        Alert.alert("Succès", `Accès accordé avec droit de ${selectedDroit}`)
        setDroitModalVisible(false)
        setPendingRequest(null)
        fetchAccessRequests()
      } else {
        Alert.alert("Erreur", data.error || "Erreur lors de l'approbation")
      }
    } catch (error) {
      console.error("Erreur approbation:", error)
      Alert.alert("Erreur", "Erreur de connexion")
    } finally {
      setRespondingRequestId(null)
    }
  }

  const handleRejectRequest = async (request: AccessRequest) => {
    Alert.alert("Confirmer le rejet", `Voulez-vous rejeter la demande de ${request.matricule_membre} ?`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Rejeter",
        style: "destructive",
        onPress: async () => {
          setRespondingRequestId(request.id)
          try {
            const response = await fetch(`${API_BASE_URL}?action=respond_access`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                access_id: request.id,
                statut: "refuse",
                droit: "lecture",
              }),
            })
            const data = await response.json()
            if (data.success) {
              Alert.alert("Succès", "Demande rejetée")
              fetchAccessRequests()
            } else {
              Alert.alert("Erreur", data.error || "Erreur lors du rejet")
            }
          } catch (error) {
            console.error("Erreur rejet:", error)
            Alert.alert("Erreur", "Erreur de connexion")
          } finally {
            setRespondingRequestId(null)
          }
        },
      },
    ])
  }

  const onRefresh = () => {
    setRefreshing(true)
    setRefreshKey((prev) => prev + 1)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("fr-FR").format(amount) + " FCFA"
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
  }

  const filteredMouvements = mouvements.filter((m) => {
    if (searchText) {
      const search = searchText.toLowerCase()
      return (
        m.libelle.toLowerCase().includes(search) ||
        m.categorie?.toLowerCase().includes(search) ||
        m.montant.toString().includes(search)
      )
    }
    return true
  })

  const openAddModal = () => {
    setFormType("entree")
    setFormMontant("")
    setFormLibelle("")
    setFormCategorie("")
    setFormDate(new Date().toISOString().split("T")[0])
    setFormNotes("")
    setAddModalVisible(true)
  }

  const openEditModal = (mouvement: Mouvement) => {
    setSelectedMouvement(mouvement)
    setFormType(mouvement.type_mouvement)
    setFormMontant(mouvement.montant.toString())
    setFormLibelle(mouvement.libelle)
    setFormCategorie(mouvement.categorie || "")
    setFormDate(mouvement.date_mouvement)
    setFormNotes(mouvement.notes || "")
    setEditModalVisible(true)
  }

  const handleAddMouvement = async () => {
    if (!formMontant || !formLibelle || !formDate) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs obligatoires")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        tresorerie_id: Number.parseInt(tresorerieId),
        type_mouvement: formType,
        montant: Number.parseFloat(formMontant),
        libelle: formLibelle,
        categorie: formCategorie || null,
        date_mouvement: formDate,
        notes: formNotes || null,
        created_by: userMatricule,
      }

      const response = await fetch(`${API_BASE_URL}?action=add_mouvement`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        Alert.alert("Succès", "Mouvement ajouté avec succès")
        setAddModalVisible(false)
        setRefreshKey((prev) => prev + 1)
      } else {
        Alert.alert("Erreur", data.error || "Erreur lors de l'ajout")
      }
    } catch (error) {
      console.error("Erreur ajout:", error)
      Alert.alert("Erreur", "Erreur de connexion au serveur")
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateMouvement = async () => {
    if (!selectedMouvement || !formMontant || !formLibelle || !formDate) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs obligatoires")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        mouvement_id: selectedMouvement.id,
        montant: Number.parseFloat(formMontant),
        libelle: formLibelle,
        categorie: formCategorie || null,
        date_mouvement: formDate,
        notes: formNotes || null,
        updated_by: userMatricule,
      }

      const response = await fetch(`${API_BASE_URL}?action=update_mouvement`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        Alert.alert("Succès", "Mouvement modifié avec succès")
        setEditModalVisible(false)
        setSelectedMouvement(null)
        setRefreshKey((prev) => prev + 1)
      } else {
        Alert.alert("Erreur", data.error || "Erreur lors de la modification")
      }
    } catch (error) {
      console.error("Erreur modification:", error)
      Alert.alert("Erreur", "Erreur de connexion au serveur")
    } finally {
      setSubmitting(false)
    }
  }

  const applyFilters = () => {
    setFilterModalVisible(false)
    setRefreshKey((prev) => prev + 1)
  }

  const resetFilters = () => {
    setFilterType("tous")
    setDateDebut("")
    setDateFin("")
    setFilterModalVisible(false)
    setRefreshKey((prev) => prev + 1)
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0A7C58" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    )
  }

  if (!tresorerie) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={64} color="#DC2626" />
        <Text style={styles.errorTitle}>Trésorerie introuvable</Text>
        <TouchableOpacity style={styles.errorButton} onPress={() => router.back()}>
          <Text style={styles.errorButtonText}>Retour</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0A7C58" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {tresorerie.libelle_organe}
            </Text>
            <Text style={styles.headerSubtitle}>
              {tresorerie.organe} • {tresorerie.mandat_debut} - {tresorerie.mandat_fin}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {isPresident && (
              <TouchableOpacity style={styles.requestsButton} onPress={openAccessRequestsModal}>
                <Ionicons name="people" size={20} color="#fff" />
              </TouchableOpacity>
            )}
            <View style={[styles.droitBadge, userDroit === "ecriture" ? styles.droitEcriture : styles.droitLecture]}>
              <Ionicons name={userDroit === "ecriture" ? "create" : "eye"} size={14} color="#fff" />
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#0A7C58"]} />}
      >
        {/* Stats */}
        {stats && (
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Solde</Text>
              <Text style={[styles.statValue, stats.solde >= 0 ? styles.positive : styles.negative]}>
                {formatCurrency(stats.solde)}
              </Text>
            </View>
            <View style={styles.statsRow}>
              <View style={[styles.statCardSmall, styles.statEntree]}>
                <Ionicons name="arrow-down" size={20} color="#059669" />
                <Text style={styles.statSmallLabel}>Entrées</Text>
                <Text style={styles.statSmallValue}>{formatCurrency(stats.total_entree)}</Text>
              </View>
              <View style={[styles.statCardSmall, styles.statSortie]}>
                <Ionicons name="arrow-up" size={20} color="#DC2626" />
                <Text style={styles.statSmallLabel}>Sorties</Text>
                <Text style={styles.statSmallValue}>{formatCurrency(stats.total_sortie)}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Filtres et recherche */}
        <View style={styles.filtersContainer}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#9CA3AF" />
            <TextInput
              style={styles.searchInput}
              placeholder="Rechercher..."
              placeholderTextColor="#9CA3AF"
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>
          <TouchableOpacity style={styles.filterButton} onPress={() => setFilterModalVisible(true)}>
            <Ionicons name="filter" size={20} color="#0A7C58" />
          </TouchableOpacity>
        </View>

        {/* Liste des mouvements */}
        <View style={styles.mouvementsContainer}>
          <Text style={styles.sectionTitle}>Mouvements ({filteredMouvements.length})</Text>
          {filteredMouvements.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Aucun mouvement</Text>
            </View>
          ) : (
            <FlatList
              data={filteredMouvements}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.mouvementItem}
                  onPress={() => (userDroit === "ecriture" ? openEditModal(item) : null)}
                  activeOpacity={userDroit === "ecriture" ? 0.7 : 1}
                >
                  <View
                    style={[
                      styles.mouvementIcon,
                      item.type_mouvement === "entree" ? styles.iconEntree : styles.iconSortie,
                    ]}
                  >
                    <Ionicons
                      name={item.type_mouvement === "entree" ? "arrow-down" : "arrow-up"}
                      size={20}
                      color="#fff"
                    />
                  </View>
                  <View style={styles.mouvementInfo}>
                    <Text style={styles.mouvementLibelle}>{item.libelle}</Text>
                    {item.categorie && <Text style={styles.mouvementCategorie}>{item.categorie}</Text>}
                    <View style={styles.mouvementMeta}>
                      <View style={styles.metaItem}>
                        <Ionicons name="calendar-outline" size={12} color="#9CA3AF" />
                        <Text style={styles.mouvementDate}>{formatDate(item.date_mouvement)}</Text>
                      </View>
                      {item.updated_by && (
                        <View style={styles.editedBadge}>
                          <Ionicons name="create-outline" size={10} color="#6B7280" />
                          <Text style={styles.editedText}>Modifié</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <Text
                    style={[styles.mouvementMontant, item.type_mouvement === "entree" ? styles.entree : styles.sortie]}
                  >
                    {item.type_mouvement === "entree" ? "+" : "-"}
                    {formatCurrency(item.montant)}
                  </Text>
                </TouchableOpacity>
              )}
              scrollEnabled={false}
            />
          )}
        </View>
      </ScrollView>

      {/* Bouton flottant */}
      {userDroit === "ecriture" && (
        <TouchableOpacity style={styles.fab} onPress={openAddModal}>
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      {/* Modal Ajouter */}
      <Modal
        visible={addModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAddModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ajouter un mouvement</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[styles.typeButton, formType === "entree" && styles.typeButtonEntree]}
                  onPress={() => setFormType("entree")}
                >
                  <Ionicons name="arrow-down" size={20} color={formType === "entree" ? "#fff" : "#059669"} />
                  <Text style={[styles.typeButtonText, formType === "entree" && styles.typeButtonTextActive]}>
                    Entrée
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeButton, formType === "sortie" && styles.typeButtonSortie]}
                  onPress={() => setFormType("sortie")}
                >
                  <Ionicons name="arrow-up" size={20} color={formType === "sortie" ? "#fff" : "#DC2626"} />
                  <Text style={[styles.typeButtonText, formType === "sortie" && styles.typeButtonTextActive]}>
                    Sortie
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Montant *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={formMontant}
                  onChangeText={setFormMontant}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Libellé *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Cotisation, Achat matériel..."
                  placeholderTextColor="#9CA3AF"
                  value={formLibelle}
                  onChangeText={setFormLibelle}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Catégorie</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Cotisation, Matériel, Événement..."
                  placeholderTextColor="#9CA3AF"
                  value={formCategorie}
                  onChangeText={setFormCategorie}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Date *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="AAAA-MM-JJ"
                  placeholderTextColor="#9CA3AF"
                  value={formDate}
                  onChangeText={setFormDate}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Notes</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Informations complémentaires..."
                  placeholderTextColor="#9CA3AF"
                  value={formNotes}
                  onChangeText={setFormNotes}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setAddModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, submitting && styles.modalSubmitButtonDisabled]}
                onPress={handleAddMouvement}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitText}>Ajouter</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Modifier */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier le mouvement</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[styles.typeButton, formType === "entree" && styles.typeButtonEntree]}
                  onPress={() => setFormType("entree")}
                >
                  <Ionicons name="arrow-down" size={20} color={formType === "entree" ? "#fff" : "#059669"} />
                  <Text style={[styles.typeButtonText, formType === "entree" && styles.typeButtonTextActive]}>
                    Entrée
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeButton, formType === "sortie" && styles.typeButtonSortie]}
                  onPress={() => setFormType("sortie")}
                >
                  <Ionicons name="arrow-up" size={20} color={formType === "sortie" ? "#fff" : "#DC2626"} />
                  <Text style={[styles.typeButtonText, formType === "sortie" && styles.typeButtonTextActive]}>
                    Sortie
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Montant *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={formMontant}
                  onChangeText={setFormMontant}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Libellé *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Cotisation, Achat matériel..."
                  placeholderTextColor="#9CA3AF"
                  value={formLibelle}
                  onChangeText={setFormLibelle}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Catégorie</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Cotisation, Matériel, Événement..."
                  placeholderTextColor="#9CA3AF"
                  value={formCategorie}
                  onChangeText={setFormCategorie}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Date *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="AAAA-MM-JJ"
                  placeholderTextColor="#9CA3AF"
                  value={formDate}
                  onChangeText={setFormDate}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Notes</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Informations complémentaires..."
                  placeholderTextColor="#9CA3AF"
                  value={formNotes}
                  onChangeText={setFormNotes}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>

              {selectedMouvement && (
                <View style={styles.infoBox}>
                  <Ionicons name="information-circle" size={16} color="#3B82F6" />
                  <Text style={styles.infoText}>
                    Créé par {selectedMouvement.created_by} le {formatDate(selectedMouvement.created_at)}
                  </Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setEditModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, submitting && styles.modalSubmitButtonDisabled]}
                onPress={handleUpdateMouvement}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitText}>Modifier</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Filtres */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filtres</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Type</Text>
                <View style={styles.filterTypeSelector}>
                  {["tous", "entree", "sortie"].map((type) => (
                    <TouchableOpacity
                      key={type}
                      style={[styles.filterTypeButton, filterType === type && styles.filterTypeButtonActive]}
                      onPress={() => setFilterType(type as "tous" | "entree" | "sortie")}
                    >
                      <Text style={[styles.filterTypeText, filterType === type && styles.filterTypeTextActive]}>
                        {type === "tous" ? "Tous" : type === "entree" ? "Entrées" : "Sorties"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Date début</Text>
                <TextInput
                  style={styles.input}
                  placeholder="AAAA-MM-JJ"
                  placeholderTextColor="#9CA3AF"
                  value={dateDebut}
                  onChangeText={setDateDebut}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Date fin</Text>
                <TextInput
                  style={styles.input}
                  placeholder="AAAA-MM-JJ"
                  placeholderTextColor="#9CA3AF"
                  value={dateFin}
                  onChangeText={setDateFin}
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalCancelButton} onPress={resetFilters}>
                <Text style={styles.modalCancelText}>Réinitialiser</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSubmitButton} onPress={applyFilters}>
                <Text style={styles.modalSubmitText}>Appliquer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Demandes d'accès */}
      <Modal
        visible={accessRequestsModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAccessRequestsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Demandes d'accès</Text>
              <TouchableOpacity onPress={() => setAccessRequestsModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {loadingRequests ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#0A7C58" />
                </View>
              ) : accessRequests.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="people-outline" size={48} color="#D1D5DB" />
                  <Text style={styles.emptyText}>Aucune demande en attente</Text>
                </View>
              ) : (
                accessRequests.map((request) => (
                  <View key={request.id} style={styles.requestItem}>
                    <View style={styles.requestInfo}>
                      <Text style={styles.requestMatricule}>{request.matricule_membre}</Text>
                      <Text style={styles.requestDate}>{formatDate(request.demande_at)}</Text>
                    </View>
                    <View style={styles.requestActions}>
                      <TouchableOpacity
                        style={styles.approveButton}
                        onPress={() => handleApproveRequest(request)}
                        disabled={respondingRequestId === request.id}
                      >
                        {respondingRequestId === request.id ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Ionicons name="checkmark" size={20} color="#fff" />
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.rejectButton}
                        onPress={() => handleRejectRequest(request)}
                        disabled={respondingRequestId === request.id}
                      >
                        <Ionicons name="close" size={20} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal choix du droit */}
      <Modal
        visible={droitModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setDroitModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: 300 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choisir le droit d'accès</Text>
              <TouchableOpacity onPress={() => setDroitModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <TouchableOpacity
                style={[styles.droitOption, selectedDroit === "lecture" && styles.droitOptionSelected]}
                onPress={() => setSelectedDroit("lecture")}
              >
                <Ionicons name="eye" size={24} color={selectedDroit === "lecture" ? "#0A7C58" : "#6B7280"} />
                <View style={styles.droitOptionText}>
                  <Text style={styles.droitOptionTitle}>Lecture</Text>
                  <Text style={styles.droitOptionDesc}>Peut consulter les mouvements</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.droitOption, selectedDroit === "ecriture" && styles.droitOptionSelected]}
                onPress={() => setSelectedDroit("ecriture")}
              >
                <Ionicons name="create" size={24} color={selectedDroit === "ecriture" ? "#0A7C58" : "#6B7280"} />
                <View style={styles.droitOptionText}>
                  <Text style={styles.droitOptionTitle}>Écriture</Text>
                  <Text style={styles.droitOptionDesc}>Peut ajouter et modifier les mouvements</Text>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalCancelButton} onPress={() => setDroitModalVisible(false)}>
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSubmitButton} onPress={confirmApproval}>
                <Text style={styles.modalSubmitText}>Confirmer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6B7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    padding: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
  },
  errorButton: {
    marginTop: 20,
    backgroundColor: "#0A7C58",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  errorButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  header: {
    backgroundColor: "#0A7C58",
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  requestsButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  droitBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  droitEcriture: {
    backgroundColor: "#059669",
  },
  droitLecture: {
    backgroundColor: "#3B82F6",
  },
  content: {
    flex: 1,
  },
  statsContainer: {
    padding: 16,
  },
  statCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  statValue: {
    fontSize: 28,
    fontWeight: "700",
    marginTop: 4,
  },
  positive: {
    color: "#059669",
  },
  negative: {
    color: "#DC2626",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statCardSmall: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statEntree: {
    borderLeftWidth: 3,
    borderLeftColor: "#059669",
  },
  statSortie: {
    borderLeftWidth: 3,
    borderLeftColor: "#DC2626",
  },
  statSmallLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  statSmallValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 2,
  },
  filtersContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 12,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#1F2937",
  },
  filterButton: {
    width: 44,
    height: 44,
    backgroundColor: "#fff",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  mouvementsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 12,
  },
  mouvementItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  mouvementIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  iconEntree: {
    backgroundColor: "#059669",
  },
  iconSortie: {
    backgroundColor: "#DC2626",
  },
  mouvementInfo: {
    flex: 1,
    marginLeft: 12,
  },
  mouvementLibelle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  mouvementCategorie: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  mouvementMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 8,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  mouvementDate: {
    fontSize: 11,
    color: "#9CA3AF",
  },
  editedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  editedText: {
    fontSize: 10,
    color: "#6B7280",
  },
  mouvementMontant: {
    fontSize: 14,
    fontWeight: "700",
  },
  entree: {
    color: "#059669",
  },
  sortie: {
    color: "#DC2626",
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#0A7C58",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  modalBody: {
    padding: 20,
  },
  modalFooter: {
    flexDirection: "row",
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  modalSubmitButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#0A7C58",
    alignItems: "center",
  },
  modalSubmitButtonDisabled: {
    opacity: 0.6,
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
  typeSelector: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  typeButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    gap: 8,
  },
  typeButtonEntree: {
    backgroundColor: "#059669",
    borderColor: "#059669",
  },
  typeButtonSortie: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
  },
  typeButtonTextActive: {
    color: "#fff",
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#1F2937",
    backgroundColor: "#fff",
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  infoText: {
    fontSize: 12,
    color: "#3B82F6",
    flex: 1,
  },
  filterTypeSelector: {
    flexDirection: "row",
    gap: 8,
  },
  filterTypeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
  },
  filterTypeButtonActive: {
    backgroundColor: "#0A7C58",
    borderColor: "#0A7C58",
  },
  filterTypeText: {
    fontSize: 14,
    color: "#6B7280",
  },
  filterTypeTextActive: {
    color: "#fff",
    fontWeight: "600",
  },
  requestItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  requestInfo: {
    flex: 1,
  },
  requestMatricule: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  requestDate: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  requestActions: {
    flexDirection: "row",
    gap: 8,
  },
  approveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#059669",
    justifyContent: "center",
    alignItems: "center",
  },
  rejectButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#DC2626",
    justifyContent: "center",
    alignItems: "center",
  },
  droitOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 12,
    gap: 12,
  },
  droitOptionSelected: {
    borderColor: "#0A7C58",
    backgroundColor: "#F0FDF4",
  },
  droitOptionText: {
    flex: 1,
  },
  droitOptionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  droitOptionDesc: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
})
