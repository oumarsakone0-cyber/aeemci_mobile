"use client"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useFocusEffect } from "@react-navigation/native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useCallback, useEffect, useState } from "react"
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
const API_BASE_URL = "https://sogetrag.com/apistage/stock-api.php"

interface Materiel {
  id: number
  nom: string
  description?: string
  quantite: number
  categorie?: string
  created_by: string
  created_at: string
  updated_by?: string
  updated_at?: string
}

interface MouvementMateriel {
  id: number
  materiel_id: number
  type_mouvement: "ajout" | "retrait"
  quantite: number
  motif: string
  notes?: string
  created_by: string
  created_at: string
}

interface Stats {
  total_materiels: number
  total_quantite: number
  ajouts_mois: number
  retraits_mois: number
}

interface StockDetails {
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
  stock_id: number
  matricule_membre: string
  droit: string
  statut: string
  demande_at: string
  libelle_organe: string
  organe: string
}

const MOTIFS_AJOUT = ["Don reçu", "Achat", "Transfert entrant", "Récupération", "Fabrication", "Autre"]
const MOTIFS_RETRAIT = ["Perte", "Endommagé", "Don effectué", "Transfert sortant", "Vol", "Usure", "Autre"]
const CATEGORIES = ["Mobilier", "Électronique", "Bureautique", "Cuisine", "Décoration", "Outils", "Textile", "Autre"]

export default function StockDetailsScreen() {
  const { id } = useLocalSearchParams()
  const router = useRouter()
  const stockId = id as string

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [stock, setStock] = useState<StockDetails | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [materiels, setMateriels] = useState<Materiel[]>([])
  const [userMatricule, setUserMatricule] = useState("")
  const [userDroit, setUserDroit] = useState<"lecture" | "ecriture">("lecture")
  const [refreshKey, setRefreshKey] = useState(0)

  // Filtres
  const [searchText, setSearchText] = useState("")
  const [filterCategorie, setFilterCategorie] = useState<string>("")

  // Modales
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [mouvementModalVisible, setMouvementModalVisible] = useState(false)
  const [historyModalVisible, setHistoryModalVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [selectedMateriel, setSelectedMateriel] = useState<Materiel | null>(null)
  const [mouvements, setMouvements] = useState<MouvementMateriel[]>([])

  const [accessRequestsModalVisible, setAccessRequestsModalVisible] = useState(false)
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([])
  const [loadingRequests, setLoadingRequests] = useState(false)
  const [respondingRequestId, setRespondingRequestId] = useState<number | null>(null)
  const [selectedDroit, setSelectedDroit] = useState<"lecture" | "ecriture">("lecture")
  const [droitModalVisible, setDroitModalVisible] = useState(false)
  const [pendingRequest, setPendingRequest] = useState<AccessRequest | null>(null)
  const [isPresident, setIsPresident] = useState(false)

  // Formulaire matériel
  const [formNom, setFormNom] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formQuantite, setFormQuantite] = useState("")
  const [formCategorie, setFormCategorie] = useState("")
  const [submitting, setSubmitting] = useState(false)

  // Formulaire mouvement
  const [mouvementType, setMouvementType] = useState<"ajout" | "retrait">("ajout")
  const [mouvementQuantite, setMouvementQuantite] = useState("")
  const [mouvementMotif, setMouvementMotif] = useState("")
  const [mouvementNotes, setMouvementNotes] = useState("")

  // Pickers
  const [categoriePickerVisible, setCategoriePickerVisible] = useState(false)
  const [motifPickerVisible, setMotifPickerVisible] = useState(false)

  useEffect(() => {
    loadUserData()
  }, [])

  useEffect(() => {
    if (userMatricule) {
      loadData()
    }
  }, [userMatricule, refreshKey])

  useFocusEffect(
    useCallback(() => {
      if (userMatricule) {
        setRefreshKey((prev) => prev + 1)
      }
    }, [userMatricule]),
  )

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
      await Promise.all([fetchStockDetails(), fetchStats(), fetchMateriels()])
    } catch (error) {
      console.error("Erreur chargement données:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const fetchStockDetails = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_stock_details&stock_id=${stockId}&matricule=${userMatricule}&t=${Date.now()}&r=${Math.random()}&k=${refreshKey}`
      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success && data.stock) {
        setStock(data.stock)
        setUserDroit(data.stock.user_droit || "lecture")
        setIsPresident(data.stock.matricule_president === userMatricule)
      }
    } catch (error) {
      console.error("Erreur détails:", error)
    }
  }

  const fetchStats = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_stats&stock_id=${stockId}&matricule=${userMatricule}&t=${Date.now()}&r=${Math.random()}&k=${refreshKey}`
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

  const fetchMateriels = async () => {
    try {
      let url = `${API_BASE_URL}?action=get_materiels&stock_id=${stockId}&matricule=${userMatricule}&t=${Date.now()}&r=${Math.random()}&k=${refreshKey}`
      if (filterCategorie) {
        url += `&categorie=${filterCategorie}`
      }

      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success) {
        setMateriels(data.materiels || [])
        if (data.user_droit) {
          setUserDroit(data.user_droit)
        }
      }
    } catch (error) {
      console.error("Erreur materiels:", error)
    }
  }

  const fetchMouvements = async (materielId: number) => {
    try {
      const url = `${API_BASE_URL}?action=get_mouvements&materiel_id=${materielId}&t=${Date.now()}&r=${Math.random()}`
      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
      })
      const data = await response.json()
      if (data.success) {
        setMouvements(data.mouvements || [])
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
        const requestsForThisStock = (data.requests || []).filter(
          (req: AccessRequest) => req.stock_id === Number.parseInt(stockId),
        )
        setAccessRequests(requestsForThisStock)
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

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
  }

  const filteredMateriels = materiels.filter((m) => {
    if (searchText) {
      const search = searchText.toLowerCase()
      return (
        m.nom.toLowerCase().includes(search) ||
        m.categorie?.toLowerCase().includes(search) ||
        m.description?.toLowerCase().includes(search)
      )
    }
    return true
  })

  const openAddModal = () => {
    setFormNom("")
    setFormDescription("")
    setFormQuantite("1")
    setFormCategorie("")
    setAddModalVisible(true)
  }

  const openEditModal = (materiel: Materiel) => {
    setSelectedMateriel(materiel)
    setFormNom(materiel.nom)
    setFormDescription(materiel.description || "")
    setFormCategorie(materiel.categorie || "")
    setEditModalVisible(true)
  }

  const openMouvementModal = (materiel: Materiel, type: "ajout" | "retrait") => {
    setSelectedMateriel(materiel)
    setMouvementType(type)
    setMouvementQuantite("")
    setMouvementMotif("")
    setMouvementNotes("")
    setMouvementModalVisible(true)
  }

  const openHistoryModal = async (materiel: Materiel) => {
    setSelectedMateriel(materiel)
    await fetchMouvements(materiel.id)
    setHistoryModalVisible(true)
  }

  const openDeleteModal = (materiel: Materiel) => {
    setSelectedMateriel(materiel)
    setDeleteModalVisible(true)
  }

  const handleAddMateriel = async () => {
    if (!formNom || !formQuantite) {
      Alert.alert("Erreur", "Veuillez remplir le nom et la quantité")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        stock_id: Number.parseInt(stockId),
        nom: formNom,
        description: formDescription || null,
        quantite: Number.parseInt(formQuantite),
        categorie: formCategorie || null,
        created_by: userMatricule,
      }

      const response = await fetch(`${API_BASE_URL}?action=add_materiel`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        Alert.alert("Succès", "Matériel ajouté avec succès")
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

  const handleUpdateMateriel = async () => {
    if (!selectedMateriel || !formNom) {
      Alert.alert("Erreur", "Veuillez remplir le nom du matériel")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        materiel_id: selectedMateriel.id,
        nom: formNom,
        description: formDescription || null,
        categorie: formCategorie || null,
        updated_by: userMatricule,
      }

      const response = await fetch(`${API_BASE_URL}?action=update_materiel`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        Alert.alert("Succès", "Matériel modifié avec succès")
        setEditModalVisible(false)
        setSelectedMateriel(null)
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

  const handleDeleteMateriel = async () => {
    if (!selectedMateriel) return

    setSubmitting(true)
    try {
      const response = await fetch(`${API_BASE_URL}?action=delete_materiel`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify({
          materiel_id: selectedMateriel.id,
          deleted_by: userMatricule,
        }),
      })

      const data = await response.json()

      if (data.success) {
        Alert.alert("Succès", "Matériel supprimé avec succès")
        setDeleteModalVisible(false)
        setSelectedMateriel(null)
        setRefreshKey((prev) => prev + 1)
      } else {
        Alert.alert("Erreur", data.error || "Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Erreur suppression:", error)
      Alert.alert("Erreur", "Erreur de connexion au serveur")
    } finally {
      setSubmitting(false)
    }
  }

  const handleMouvement = async () => {
    if (!selectedMateriel || !mouvementQuantite || !mouvementMotif) {
      Alert.alert("Erreur", "Veuillez remplir la quantité et le motif")
      return
    }

    const qty = Number.parseInt(mouvementQuantite)
    if (mouvementType === "retrait" && qty > selectedMateriel.quantite) {
      Alert.alert("Erreur", "Quantité insuffisante en stock")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        materiel_id: selectedMateriel.id,
        type_mouvement: mouvementType,
        quantite: qty,
        motif: mouvementMotif,
        notes: mouvementNotes || null,
        created_by: userMatricule,
      }

      const response = await fetch(`${API_BASE_URL}?action=add_mouvement`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        Alert.alert("Succès", `${mouvementType === "ajout" ? "Ajout" : "Retrait"} effectué avec succès`)
        setMouvementModalVisible(false)
        setSelectedMateriel(null)
        setRefreshKey((prev) => prev + 1)
      } else {
        Alert.alert("Erreur", data.error || "Erreur lors du mouvement")
      }
    } catch (error) {
      console.error("Erreur mouvement:", error)
      Alert.alert("Erreur", "Erreur de connexion au serveur")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#10B981" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    )
  }

  if (!stock) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={64} color="#DC2626" />
        <Text style={styles.errorTitle}>Stock introuvable</Text>
        <TouchableOpacity style={styles.errorButton} onPress={() => router.back()}>
          <Text style={styles.errorButtonText}>Retour</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#10B981" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {stock.libelle_organe}
            </Text>
            <Text style={styles.headerSubtitle}>
              {stock.organe} • {stock.mandat_debut} - {stock.mandat_fin}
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#10B981"]} />}
      >
        {/* Stats */}
        {stats && (
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Matériels</Text>
              <Text style={styles.statValue}>{stats.total_materiels}</Text>
            </View>
            <View style={styles.statsRow}>
              <View style={[styles.statCardSmall, styles.statAjout]}>
                <Ionicons name="cube" size={20} color="#10B981" />
                <Text style={styles.statSmallLabel}>Quantité totale</Text>
                <Text style={styles.statSmallValue}>{stats.total_quantite}</Text>
              </View>
              <View style={[styles.statCardSmall, styles.statRetrait]}>
                <Ionicons name="swap-horizontal" size={20} color="#3B82F6" />
                <Text style={styles.statSmallLabel}>Mouvements ce mois</Text>
                <Text style={styles.statSmallValue}>{stats.ajouts_mois + stats.retraits_mois}</Text>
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
        </View>

        {/* Liste des matériels */}
        <View style={styles.materielsContainer}>
          <Text style={styles.sectionTitle}>Matériels ({filteredMateriels.length})</Text>
          {filteredMateriels.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>Aucun matériel</Text>
            </View>
          ) : (
            <FlatList
              data={filteredMateriels}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <View style={styles.materielItem}>
                  <View style={styles.materielIcon}>
                    <Ionicons name="cube" size={20} color="#fff" />
                  </View>
                  <View style={styles.materielInfo}>
                    <Text style={styles.materielNom}>{item.nom}</Text>
                    {item.categorie && <Text style={styles.materielCategorie}>{item.categorie}</Text>}
                    <View style={styles.materielMeta}>
                      <View style={styles.metaItem}>
                        <Ionicons name="layers-outline" size={12} color="#9CA3AF" />
                        <Text style={styles.materielQuantite}>{item.quantite} unités</Text>
                      </View>
                      {item.updated_by && (
                        <View style={styles.editedBadge}>
                          <Ionicons name="create-outline" size={10} color="#6B7280" />
                          <Text style={styles.editedText}>Modifié</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  {userDroit === "ecriture" && (
                    <View style={styles.materielActions}>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnAdd]}
                        onPress={() => openMouvementModal(item, "ajout")}
                      >
                        <Ionicons name="add" size={16} color="#10B981" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnRemove]}
                        onPress={() => openMouvementModal(item, "retrait")}
                      >
                        <Ionicons name="remove" size={16} color="#DC2626" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnHistory]}
                        onPress={() => openHistoryModal(item)}
                      >
                        <Ionicons name="time" size={16} color="#3B82F6" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnEdit]}
                        onPress={() => openEditModal(item)}
                      >
                        <Ionicons name="create" size={16} color="#F59E0B" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.actionBtnDelete]}
                        onPress={() => openDeleteModal(item)}
                      >
                        <Ionicons name="trash" size={16} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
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

      {/* Modal Ajouter Matériel */}
      <Modal
        visible={addModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAddModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ajouter un matériel</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nom du matériel *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Chaise, Table, Ordinateur..."
                  placeholderTextColor="#9CA3AF"
                  value={formNom}
                  onChangeText={setFormNom}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Description du matériel..."
                  placeholderTextColor="#9CA3AF"
                  value={formDescription}
                  onChangeText={setFormDescription}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Quantité initiale *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="1"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={formQuantite}
                  onChangeText={setFormQuantite}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Catégorie</Text>
                <TouchableOpacity style={styles.selectButton} onPress={() => setCategoriePickerVisible(true)}>
                  <Text style={formCategorie ? styles.selectButtonTextSelected : styles.selectButtonText}>
                    {formCategorie || "Sélectionner une catégorie"}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#6B7280" />
                </TouchableOpacity>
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
                onPress={handleAddMateriel}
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

      {/* Modal Modifier Matériel */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier le matériel</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nom du matériel *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Chaise, Table, Ordinateur..."
                  placeholderTextColor="#9CA3AF"
                  value={formNom}
                  onChangeText={setFormNom}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Description</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Description du matériel..."
                  placeholderTextColor="#9CA3AF"
                  value={formDescription}
                  onChangeText={setFormDescription}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Catégorie</Text>
                <TouchableOpacity style={styles.selectButton} onPress={() => setCategoriePickerVisible(true)}>
                  <Text style={formCategorie ? styles.selectButtonTextSelected : styles.selectButtonText}>
                    {formCategorie || "Sélectionner une catégorie"}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              {selectedMateriel && (
                <View style={styles.infoBox}>
                  <Ionicons name="information-circle" size={16} color="#3B82F6" />
                  <Text style={styles.infoText}>
                    Créé par {selectedMateriel.created_by} le {formatDate(selectedMateriel.created_at)}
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
                onPress={handleUpdateMateriel}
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

      {/* Modal Mouvement */}
      <Modal
        visible={mouvementModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMouvementModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {mouvementType === "ajout" ? "Ajouter" : "Retirer"} - {selectedMateriel?.nom}
              </Text>
              <TouchableOpacity onPress={() => setMouvementModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[styles.typeButton, mouvementType === "ajout" && styles.typeButtonAjout]}
                  onPress={() => {
                    setMouvementType("ajout")
                    setMouvementMotif("")
                  }}
                >
                  <Ionicons name="add" size={20} color={mouvementType === "ajout" ? "#fff" : "#10B981"} />
                  <Text style={[styles.typeButtonText, mouvementType === "ajout" && styles.typeButtonTextActive]}>
                    Ajout
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeButton, mouvementType === "retrait" && styles.typeButtonRetrait]}
                  onPress={() => {
                    setMouvementType("retrait")
                    setMouvementMotif("")
                  }}
                >
                  <Ionicons name="remove" size={20} color={mouvementType === "retrait" ? "#fff" : "#DC2626"} />
                  <Text style={[styles.typeButtonText, mouvementType === "retrait" && styles.typeButtonTextActive]}>
                    Retrait
                  </Text>
                </TouchableOpacity>
              </View>

              {selectedMateriel && (
                <View style={styles.stockInfo}>
                  <Text style={styles.stockInfoText}>Stock actuel: {selectedMateriel.quantite} unités</Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Quantité *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={mouvementQuantite}
                  onChangeText={setMouvementQuantite}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Motif *</Text>
                <TouchableOpacity style={styles.selectButton} onPress={() => setMotifPickerVisible(true)}>
                  <Text style={mouvementMotif ? styles.selectButtonTextSelected : styles.selectButtonText}>
                    {mouvementMotif || "Sélectionner un motif"}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Notes</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Informations complémentaires..."
                  placeholderTextColor="#9CA3AF"
                  value={mouvementNotes}
                  onChangeText={setMouvementNotes}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setMouvementModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitButton, submitting && styles.modalSubmitButtonDisabled]}
                onPress={handleMouvement}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitText}>{mouvementType === "ajout" ? "Ajouter" : "Retirer"}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Historique */}
      <Modal
        visible={historyModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Historique - {selectedMateriel?.nom}</Text>
              <TouchableOpacity onPress={() => setHistoryModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {mouvements.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="time-outline" size={48} color="#D1D5DB" />
                  <Text style={styles.emptyText}>Aucun mouvement</Text>
                </View>
              ) : (
                mouvements.map((mouvement) => (
                  <View key={mouvement.id} style={styles.historyItem}>
                    <View
                      style={[
                        styles.historyIcon,
                        mouvement.type_mouvement === "ajout" ? styles.historyIconAjout : styles.historyIconRetrait,
                      ]}
                    >
                      <Ionicons
                        name={mouvement.type_mouvement === "ajout" ? "trending-up" : "trending-down"}
                        size={16}
                        color={mouvement.type_mouvement === "ajout" ? "#10B981" : "#DC2626"}
                      />
                    </View>
                    <View style={styles.historyInfo}>
                      <View style={styles.historyHeader}>
                        <Text
                          style={[
                            styles.historyQuantite,
                            mouvement.type_mouvement === "ajout"
                              ? styles.historyQuantiteAjout
                              : styles.historyQuantiteRetrait,
                          ]}
                        >
                          {mouvement.type_mouvement === "ajout" ? "+" : "-"}
                          {mouvement.quantite}
                        </Text>
                        <Text style={styles.historyDate}>{formatDate(mouvement.created_at)}</Text>
                      </View>
                      <Text style={styles.historyMotif}>{mouvement.motif}</Text>
                      {mouvement.notes && <Text style={styles.historyNotes}>{mouvement.notes}</Text>}
                      <Text style={styles.historyCreatedBy}>Par {mouvement.created_by}</Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Supprimer */}
      <Modal
        visible={deleteModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: 280 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Supprimer le matériel</Text>
              <TouchableOpacity onPress={() => setDeleteModalVisible(false)}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.deleteWarning}>
                <Ionicons name="warning" size={48} color="#DC2626" />
                <Text style={styles.deleteWarningText}>
                  Êtes-vous sûr de vouloir supprimer "{selectedMateriel?.nom}" ?
                </Text>
                <Text style={styles.deleteWarningSubtext}>Cette action est irréversible.</Text>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setDeleteModalVisible(false)}
                disabled={submitting}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDeleteButton, submitting && styles.modalSubmitButtonDisabled]}
                onPress={handleDeleteMateriel}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitText}>Supprimer</Text>
                )}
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
                  <ActivityIndicator size="large" color="#10B981" />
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
                <Ionicons name="eye" size={24} color={selectedDroit === "lecture" ? "#10B981" : "#6B7280"} />
                <View style={styles.droitOptionText}>
                  <Text style={styles.droitOptionTitle}>Lecture</Text>
                  <Text style={styles.droitOptionDesc}>Peut consulter les matériels</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.droitOption, selectedDroit === "ecriture" && styles.droitOptionSelected]}
                onPress={() => setSelectedDroit("ecriture")}
              >
                <Ionicons name="create" size={24} color={selectedDroit === "ecriture" ? "#10B981" : "#6B7280"} />
                <View style={styles.droitOptionText}>
                  <Text style={styles.droitOptionTitle}>Écriture</Text>
                  <Text style={styles.droitOptionDesc}>Peut ajouter et modifier les matériels</Text>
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

      {/* Modal Picker Catégorie */}
      <Modal
        visible={categoriePickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCategoriePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerModal}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Sélectionner une catégorie</Text>
              <TouchableOpacity onPress={() => setCategoriePickerVisible(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={CATEGORIES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.pickerItem, formCategorie === item && styles.pickerItemSelected]}
                  onPress={() => {
                    setFormCategorie(item)
                    setCategoriePickerVisible(false)
                  }}
                >
                  <Text style={styles.pickerItemTitle}>{item}</Text>
                  {formCategorie === item && <Ionicons name="checkmark-circle" size={24} color="#10B981" />}
                </TouchableOpacity>
              )}
              style={styles.pickerList}
            />
          </View>
        </View>
      </Modal>

      {/* Modal Picker Motif */}
      <Modal
        visible={motifPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMotifPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerModal}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Sélectionner un motif</Text>
              <TouchableOpacity onPress={() => setMotifPickerVisible(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={mouvementType === "ajout" ? MOTIFS_AJOUT : MOTIFS_RETRAIT}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.pickerItem, mouvementMotif === item && styles.pickerItemSelected]}
                  onPress={() => {
                    setMouvementMotif(item)
                    setMotifPickerVisible(false)
                  }}
                >
                  <Text style={styles.pickerItemTitle}>{item}</Text>
                  {mouvementMotif === item && <Ionicons name="checkmark-circle" size={24} color="#10B981" />}
                </TouchableOpacity>
              )}
              style={styles.pickerList}
            />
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
    backgroundColor: "#10B981",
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
    backgroundColor: "#10B981",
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
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  droitEcriture: {
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  droitLecture: {
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  content: {
    flex: 1,
  },
  statsContainer: {
    padding: 16,
    gap: 12,
  },
  statCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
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
    color: "#1F2937",
    marginTop: 4,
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
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statAjout: {
    borderLeftWidth: 3,
    borderLeftColor: "#10B981",
  },
  statRetrait: {
    borderLeftWidth: 3,
    borderLeftColor: "#3B82F6",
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
  materielsContainer: {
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
  materielItem: {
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
  materielIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#10B981",
    justifyContent: "center",
    alignItems: "center",
  },
  materielInfo: {
    flex: 1,
    marginLeft: 12,
  },
  materielNom: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  materielCategorie: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  materielMeta: {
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
  materielQuantite: {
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
  materielActions: {
    flexDirection: "row",
    gap: 6,
  },
  actionBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  actionBtnAdd: {
    backgroundColor: "#D1FAE5",
  },
  actionBtnRemove: {
    backgroundColor: "#FEE2E2",
  },
  actionBtnHistory: {
    backgroundColor: "#DBEAFE",
  },
  actionBtnEdit: {
    backgroundColor: "#FEF3C7",
  },
  actionBtnDelete: {
    backgroundColor: "#FEE2E2",
  },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#10B981",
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
    backgroundColor: "#10B981",
    alignItems: "center",
  },
  modalDeleteButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#DC2626",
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
  typeButtonAjout: {
    backgroundColor: "#10B981",
    borderColor: "#10B981",
  },
  typeButtonRetrait: {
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
  stockInfo: {
    backgroundColor: "#F3F4F6",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  stockInfoText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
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
    minHeight: 80,
    textAlignVertical: "top",
  },
  selectButton: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectButtonText: {
    fontSize: 14,
    color: "#9CA3AF",
  },
  selectButtonTextSelected: {
    fontSize: 14,
    color: "#1F2937",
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
  deleteWarning: {
    alignItems: "center",
    paddingVertical: 20,
  },
  deleteWarningText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
    textAlign: "center",
  },
  deleteWarningSubtext: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 8,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#F9FAFB",
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  historyIconAjout: {
    backgroundColor: "#D1FAE5",
  },
  historyIconRetrait: {
    backgroundColor: "#FEE2E2",
  },
  historyInfo: {
    flex: 1,
    marginLeft: 12,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyQuantite: {
    fontSize: 16,
    fontWeight: "700",
  },
  historyQuantiteAjout: {
    color: "#10B981",
  },
  historyQuantiteRetrait: {
    color: "#DC2626",
  },
  historyDate: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  historyMotif: {
    fontSize: 14,
    color: "#1F2937",
    marginTop: 4,
  },
  historyNotes: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
    fontStyle: "italic",
  },
  historyCreatedBy: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 4,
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
    backgroundColor: "#10B981",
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
    borderColor: "#10B981",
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
  pickerModal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "60%",
  },
  pickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
  },
  pickerList: {
    padding: 16,
  },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    marginBottom: 8,
  },
  pickerItemSelected: {
    borderColor: "#10B981",
    backgroundColor: "#F0FDF4",
  },
  pickerItemTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#111827",
  },
})
