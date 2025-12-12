"use client"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as DocumentPicker from "expo-document-picker"
import type React from "react"
import { useCallback, useEffect, useState } from "react"
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    FlatList,
    Linking,
    Modal,
    RefreshControl,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// Import your cloudinary upload function
// import { uploadToCloudinary } from "@/lib/cloudinary";

const { width } = Dimensions.get("window")
const API_BASE_URL = "https://sogetrag.com/apistage"
const SECRETARIATS_API_URL = "https://sogetrag.com/apistage/mes_secretariats_api.php"
const SOUS_COMITES_API_URL = "https://sogetrag.com/apistage/sous-comites-api.php"
const RAPPORTS_API_URL = `${API_BASE_URL}/rapports-api.php`

// Types
interface Rapport {
  id: number
  matricule: string
  organe: string
  libelle_organe: string
  secretariat_id?: number
  sous_comite_id?: number
  periode_debut: string
  periode_fin: string
  fichier_url: string
  fichier_nom: string
  created_at: string
}

interface Secretariat {
  id: number
  nom_secretariat: string
  region_secretariat: string
}

interface SousComite {
  id: number
  nom_sous_comite: string
  secretariat_id: number
  secretariat?: string // Added for filtering by name
}

interface Notification {
  id: string
  type: "success" | "error" | "info"
  message: string
}

const MOIS = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
]

const ORGANES = ["Secrétariat Régional", "Sous-comité"]

// Simulatedcloudinary upload - replace with your actual implementation
const uploadToCloudinary = async (uri: string, type: string): Promise<string | null> => {
  // Replace this with your actual cloudinary upload logic
  // return await yourCloudinaryUpload(uri, type);

  // Simulation for demo
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(`https://res.cloudinary.com/demo/raw/upload/v${Date.now()}/rapport_${Date.now()}.pdf`)
    }, 2000)
  })
}

export default function RapportCCScreen() {
  const insets = useSafeAreaInsets()

  // State
  const [rapports, setRapports] = useState<Rapport[]>([])
  const [secretariats, setSecretariats] = useState<Secretariat[]>([])
  const [sousComites, setSousComites] = useState<SousComite[]>([])
  const [filteredSousComites, setFilteredSousComites] = useState<SousComite[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [viewMode, setViewMode] = useState<"list" | "grid">("list")
  const [userMatricule, setUserMatricule] = useState<string>("")
  const [selectedFilterMonth, setSelectedFilterMonth] = useState<string | null>(null)
  const [filterMonthPickerVisible, setFilterMonthPickerVisible] = useState(false)
  const [selectedFilterOrgane, setSelectedFilterOrgane] = useState<string | null>(null)

  // Modal states
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [organePickerVisible, setOrganePickerVisible] = useState(false)
  const [secretariatPickerVisible, setSecretariatPickerVisible] = useState(false)
  const [sousComitePickerVisible, setSousComitePickerVisible] = useState(false)
  const [moisDebutPickerVisible, setMoisDebutPickerVisible] = useState(false)
  const [moisFinPickerVisible, setMoisFinPickerVisible] = useState(false)

  // Form states
  const [selectedOrgane, setSelectedOrgane] = useState<string>("")
  const [selectedSecretariat, setSelectedSecretariat] = useState<Secretariat | null>(null)
  const [selectedSousComite, setSelectedSousComite] = useState<SousComite | null>(null)
  const [selectedMoisDebut, setSelectedMoisDebut] = useState<string>("")
  const [selectedMoisFin, setSelectedMoisFin] = useState<string>("")
  const [selectedFile, setSelectedFile] = useState<{ name: string; uri: string; size: number } | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Selected rapport for detail/delete
  const [selectedRapport, setSelectedRapport] = useState<Rapport | null>(null)

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([])

  // Animation
  const fadeAnim = useState(new Animated.Value(0))[0]

  // Get user matricule from AsyncStorage
  useEffect(() => {
    const getUserMatricule = async () => {
      try {
        const userLogged = await AsyncStorage.getItem("USER_LOGGED")
        if (userLogged) {
          const parsed = JSON.parse(userLogged)
          setUserMatricule(parsed.matricule || "")
        }
      } catch (error) {
        console.error("Erreur récupération matricule:", error)
      }
    }
    getUserMatricule()
  }, [])

  // Load data
  useEffect(() => {
    loadData()
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start()
  }, [])

  useEffect(() => {
    if (selectedOrgane === "Sous-comité" && selectedSecretariat) {
      console.log("[v0] Filtering sous-comites for secretariat:", selectedSecretariat.nom_secretariat)
      console.log("[v0] Available sous-comites:", JSON.stringify(sousComites))

      const secretariatNameClean = selectedSecretariat.nom_secretariat
        ?.replace(/^SR\s+/i, "") // Remove "SR " prefix
        ?.toLowerCase()
        ?.trim()

      console.log("[v0] Cleaned secretariat name:", secretariatNameClean)

      // Filter by secretariat name (the API returns 'secretariat' as string without "SR " prefix)
      const filtered = sousComites.filter((sc) => {
        const scSecretariatClean = sc.secretariat?.toLowerCase()?.trim()
        const match = scSecretariatClean === secretariatNameClean
        console.log(`[v0] Comparing: "${scSecretariatClean}" vs "${secretariatNameClean}" = ${match}`)
        return match
      })

      console.log("[v0] Filtered sous-comites:", filtered.length)
      setFilteredSousComites(filtered)
      setSelectedSousComite(null)
    } else {
      setFilteredSousComites([])
      setSelectedSousComite(null)
    }
  }, [selectedSecretariat, selectedOrgane, sousComites])

  const loadData = async () => {
    setLoading(true)
    try {
      await Promise.all([fetchRapports(), fetchSecretariats(), fetchSousComites()])
    } catch (error) {
      showNotification("error", "Erreur lors du chargement des données")
    }
    setLoading(false)
  }

  const fetchRapports = async () => {
    try {
      const response = await fetch(`${RAPPORTS_API_URL}?action=list`)
      const data = await response.json()
      if (Array.isArray(data)) {
        setRapports(data)
      }
    } catch (error) {
      console.error("Erreur fetch rapports:", error)
    }
  }

  const fetchSecretariats = async () => {
    try {
      const response = await fetch(`${SECRETARIATS_API_URL}?action=list&t=${Date.now()}`, {
        method: "GET",
        headers: { Accept: "application/json" },
      })
      const data = await response.json()
      console.log("[v0] Secretariats response:", data)
      if (Array.isArray(data)) {
        setSecretariats(data)
      }
    } catch (error) {
      console.error("[v0] Erreur fetch secretariats:", error)
    }
  }

  const fetchSousComites = async (secretariatRegion?: string) => {
    try {
      let url = `${SOUS_COMITES_API_URL}?action=listall&r=${Math.random()}`
      if (secretariatRegion) {
        url = `${SOUS_COMITES_API_URL}?action=list&zone=${encodeURIComponent(secretariatRegion)}&r=${Math.random()}`
      }

      console.log("[v0] Fetching sous-comites from:", url)

      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
      })
      const data = await response.json()
      console.log("[v0] Sous-comites response:", data)
      if (Array.isArray(data)) {
        setSousComites(data)
      }
    } catch (error) {
      console.error("[v0] Erreur fetch sous-comités:", error)
    }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await loadData()
    setRefreshing(false)
  }, [])

  const showNotification = (type: "success" | "error" | "info", message: string) => {
    const id = Date.now().toString()
    setNotifications((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    }, 3000)
  }

  // File picker
  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      })

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0]
        setSelectedFile({
          name: file.name,
          size: file.size || 0,
          uri: file.uri,
        })
      }
    } catch (error) {
      console.error("Erreur sélection fichier:", error)
      showNotification("error", "Erreur lors de la sélection du fichier")
    }
  }

  // Submit rapport
  const handleSubmitRapport = async () => {
    // Validation
    if (!selectedOrgane) {
      showNotification("error", "Veuillez sélectionner un organe")
      return
    }

    if (selectedOrgane === "Secrétariat Régional" && !selectedSecretariat) {
      showNotification("error", "Veuillez sélectionner un secrétariat")
      return
    }

    if (selectedOrgane === "Sous-comité" && (!selectedSecretariat || !selectedSousComite)) {
      showNotification("error", "Veuillez sélectionner un secrétariat et un sous-comité")
      return
    }

    if (!selectedMoisDebut || !selectedMoisFin) {
      showNotification("error", "Veuillez sélectionner la période")
      return
    }

    if (!selectedFile) {
      showNotification("error", "Veuillez joindre un fichier PDF")
      return
    }

    setSubmitting(true)

    try {
      // Upload file to cloudinary
      setUploadingFile(true)
      const fileUrl = await uploadToCloudinary(selectedFile.uri, "raw")
      setUploadingFile(false)

      if (!fileUrl) {
        showNotification("error", "Échec de l'upload du fichier")
        setSubmitting(false)
        return
      }

      // Prepare data
      const libelleOrgane =
        selectedOrgane === "Secrétariat Régional"
          ? selectedSecretariat?.nom_secretariat
          : selectedSousComite?.nom_sous_comite

      const rapportData = {
        matricule: userMatricule,
        organe: selectedOrgane,
        libelle_organe: libelleOrgane,
        secretariat_id: selectedSecretariat?.id,
        sous_comite_id: selectedOrgane === "Sous-comité" ? selectedSousComite?.id : null,
        periode_debut: selectedMoisDebut,
        periode_fin: selectedMoisFin,
        fichier_url: fileUrl,
        fichier_nom: selectedFile.name,
      }

      const response = await fetch(`${RAPPORTS_API_URL}?action=create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rapportData),
      })

      const result = await response.json()

      if (result.error) {
        showNotification("error", result.error)
      } else {
        showNotification("success", "Rapport ajouté avec succès")

        const newRapport: Rapport = {
          id: result.id || Date.now(), // Utiliser l'ID retourné par l'API ou un ID temporaire
          matricule: userMatricule,
          organe: selectedOrgane,
          libelle_organe: libelleOrgane || "",
          secretariat_id: selectedSecretariat?.id,
          sous_comite_id: selectedOrgane === "Sous-comité" ? selectedSousComite?.id : undefined,
          periode_debut: selectedMoisDebut,
          periode_fin: selectedMoisFin,
          fichier_url: fileUrl,
          fichier_nom: selectedFile.name,
          created_at: new Date().toISOString(),
        }

        setRapports((prevRapports) => [newRapport, ...prevRapports])

        resetForm()
        setAddModalVisible(false)
      }
    } catch (error) {
      console.error("Erreur création rapport:", error)
      showNotification("error", "Erreur lors de la création du rapport")
    }

    setSubmitting(false)
  }

  const handleDeleteRapport = async () => {
    if (!selectedRapport) return

    try {
      const response = await fetch(`${RAPPORTS_API_URL}?action=delete&id=${selectedRapport.id}`, {
        method: "DELETE",
      })
      const result = await response.json()

      if (result.success) {
        showNotification("success", "Rapport supprimé avec succès")
        setDeleteModalVisible(false)
        setSelectedRapport(null)
        fetchRapports()
      } else {
        showNotification("error", result.error || "Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Erreur suppression:", error)
      showNotification("error", "Erreur lors de la suppression")
    }
  }

  const openPdfFile = async (fileUrl: string) => {
    try {
      const supported = await Linking.canOpenURL(fileUrl)
      if (supported) {
        await Linking.openURL(fileUrl)
      } else {
        Alert.alert("Erreur", "Impossible d'ouvrir ce fichier")
      }
    } catch (error) {
      console.error("Erreur ouverture PDF:", error)
      Alert.alert("Erreur", "Impossible d'ouvrir le fichier PDF")
    }
  }

  const resetForm = () => {
    setSelectedOrgane("")
    setSelectedSecretariat(null)
    setSelectedSousComite(null)
    setSelectedMoisDebut("")
    setSelectedMoisFin("")
    setSelectedFile(null)
  }

  // Filter rapports
  const filteredRapports = rapports.filter((r) => {
    const query = searchQuery.toLowerCase()
    const matchesSearch =
      r.libelle_organe?.toLowerCase().includes(query) ||
      r.organe?.toLowerCase().includes(query) ||
      r.periode_debut?.toLowerCase().includes(query) ||
      r.periode_fin?.toLowerCase().includes(query)

    // Filter by selected month (periode_fin)
    const matchesMonth = selectedFilterMonth ? r.periode_fin?.toLowerCase() === selectedFilterMonth.toLowerCase() : true

    // Filter by organe type (SR or SC)
    const matchesOrgane = selectedFilterOrgane ? r.organe === selectedFilterOrgane : true

    return matchesSearch && matchesMonth && matchesOrgane
  })

  // Stats
  const stats = {
    total: rapports.length,
    secretariats: rapports.filter((r) => r.organe === "Secrétariat Régional").length,
    sousComites: rapports.filter((r) => r.organe === "Sous-comité").length,
  }

  // Render rapport item
  const renderRapportItem = ({ item }: { item: Rapport }) => (
    <TouchableOpacity
      style={[styles.rapportCard, viewMode === "grid" && styles.rapportCardGrid]}
      onPress={() => {
        setSelectedRapport(item)
        setDetailModalVisible(true)
      }}
      activeOpacity={0.7}
    >
      <View style={styles.rapportIconContainer}>
        <Ionicons name={item.organe === "Secrétariat Régional" ? "business" : "people"} size={24} color="#059669" />
      </View>
      <View style={styles.rapportInfo}>
        <Text style={styles.rapportTitle} numberOfLines={1}>
          {item.libelle_organe}
        </Text>
        <Text style={styles.rapportOrgane}>{item.organe}</Text>
        <Text style={styles.rapportPeriode}>
          {item.periode_debut} - {item.periode_fin}
        </Text>
      </View>
      <TouchableOpacity style={styles.pdfButton} onPress={() => openPdfFile(item.fichier_url)}>
        <Ionicons name="document-text" size={20} color="#fff" />
      </TouchableOpacity>
    </TouchableOpacity>
  )

  // Picker Modal Component
  const PickerModal = ({
    visible,
    onClose,
    title,
    data,
    renderItem,
    keyExtractor,
  }: {
    visible: boolean
    onClose: () => void
    title: string
    data: any[]
    renderItem: ({ item }: { item: any }) => React.ReactElement
    keyExtractor: (item: any) => string
  }) => (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.pickerModal}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#374151" />
            </TouchableOpacity>
          </View>
          <FlatList
            data={data}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            style={styles.pickerList}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </View>
    </Modal>
  )

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    )
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />

      {/* Notifications */}
      <View style={[styles.notificationsContainer, { top: insets.top + 10 }]}>
        {notifications.map((notif) => (
          <Animated.View
            key={notif.id}
            style={[
              styles.notification,
              notif.type === "success" && styles.notificationSuccess,
              notif.type === "error" && styles.notificationError,
              notif.type === "info" && styles.notificationInfo,
            ]}
          >
            <Ionicons
              name={
                notif.type === "success"
                  ? "checkmark-circle"
                  : notif.type === "error"
                    ? "alert-circle"
                    : "information-circle"
              }
              size={20}
              color="#fff"
            />
            <Text style={styles.notificationText}>{notif.message}</Text>
          </Animated.View>
        ))}
      </View>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Rapports CC</Text>
            <Text style={styles.headerSubtitle}>Gérez vos rapports de commission de contrôle</Text>
          </View>
          <TouchableOpacity style={styles.addButton} onPress={() => setAddModalVisible(true)}>
            <Ionicons name="add" size={24} color="#059669" />
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <TouchableOpacity
            style={[styles.statCard, selectedFilterOrgane === null && styles.statCardActive]}
            onPress={() => setSelectedFilterOrgane(null)}
          >
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.statCard, selectedFilterOrgane === "Secrétariat Régional" && styles.statCardActive]}
            onPress={() =>
              setSelectedFilterOrgane(selectedFilterOrgane === "Secrétariat Régional" ? null : "Secrétariat Régional")
            }
          >
            <Text style={styles.statNumber}>{stats.secretariats}</Text>
            <Text style={styles.statLabel}>SR</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.statCard, selectedFilterOrgane === "Sous-comité" && styles.statCardActive]}
            onPress={() => setSelectedFilterOrgane(selectedFilterOrgane === "Sous-comité" ? null : "Sous-comité")}
          >
            <Text style={styles.statNumber}>{stats.sousComites}</Text>
            <Text style={styles.statLabel}>SC</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search & View Toggle */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un rapport..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.viewToggle}>
          <TouchableOpacity
            style={[styles.viewButton, viewMode === "list" && styles.viewButtonActive]}
            onPress={() => setViewMode("list")}
          >
            <Ionicons name="list" size={20} color={viewMode === "list" ? "#059669" : "#9CA3AF"} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewButton, viewMode === "grid" && styles.viewButtonActive]}
            onPress={() => setViewMode("grid")}
          >
            <Ionicons name="grid" size={20} color={viewMode === "grid" ? "#059669" : "#9CA3AF"} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, selectedFilterMonth && styles.filterButtonActive]}
          onPress={() => setFilterMonthPickerVisible(true)}
        >
          <Ionicons name="calendar-outline" size={18} color={selectedFilterMonth ? "#fff" : "#059669"} />
          <Text style={[styles.filterButtonText, selectedFilterMonth && styles.filterButtonTextActive]}>
            {selectedFilterMonth || "Filtrer par mois"}
          </Text>
          <Ionicons name="chevron-down" size={16} color={selectedFilterMonth ? "#fff" : "#059669"} />
        </TouchableOpacity>
        {selectedFilterMonth && (
          <TouchableOpacity style={styles.clearFilterButton} onPress={() => setSelectedFilterMonth("")}>
            <Ionicons name="close-circle" size={20} color="#EF4444" />
          </TouchableOpacity>
        )}
      </View>

      {/* Rapports List */}
      <Animated.View style={[styles.listContainer, { opacity: fadeAnim }]}>
        <FlatList
          data={filteredRapports}
          renderItem={renderRapportItem}
          keyExtractor={(item) => item.id.toString()}
          numColumns={viewMode === "grid" ? 2 : 1}
          key={viewMode}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} tintColor="#059669" />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyText}>Aucun rapport trouvé</Text>
              <Text style={styles.emptySubtext}>Ajoutez votre premier rapport en appuyant sur le bouton +</Text>
            </View>
          }
        />
      </Animated.View>

      {/* Add Modal */}
      <Modal visible={addModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 10 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nouveau Rapport</Text>
              <TouchableOpacity
                onPress={() => {
                  resetForm()
                  setAddModalVisible(false)
                }}
              >
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            <View style={styles.formContainer}>
              {/* Matricule (readonly) */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Matricule</Text>
                <View style={styles.readonlyInput}>
                  <Ionicons name="person" size={20} color="#059669" />
                  <Text style={styles.readonlyText}>{userMatricule || "Non connecté"}</Text>
                </View>
              </View>

              {/* Organe Picker */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Organe *</Text>
                <TouchableOpacity style={styles.pickerButton} onPress={() => setOrganePickerVisible(true)}>
                  <Text style={selectedOrgane ? styles.pickerText : styles.pickerPlaceholder}>
                    {selectedOrgane || "Sélectionner un organe"}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
                </TouchableOpacity>
              </View>

              {/* Secretariat Picker (si organe sélectionné) */}
              {selectedOrgane && (
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>
                    {selectedOrgane === "Secrétariat Régional" ? "Secrétariat *" : "Secrétariat du sous-comité *"}
                  </Text>
                  <TouchableOpacity style={styles.pickerButton} onPress={() => setSecretariatPickerVisible(true)}>
                    <Text style={selectedSecretariat ? styles.pickerText : styles.pickerPlaceholder}>
                      {selectedSecretariat?.nom_secretariat || "Sélectionner un secrétariat"}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              )}

              {/* Sous-comité Picker (si organe = Sous-comité et secretariat sélectionné) */}
              {selectedOrgane === "Sous-comité" && selectedSecretariat && (
                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Sous-comité *</Text>
                  <TouchableOpacity style={styles.pickerButton} onPress={() => setSousComitePickerVisible(true)}>
                    <Text style={selectedSousComite ? styles.pickerText : styles.pickerPlaceholder}>
                      {selectedSousComite?.nom_sous_comite || "Sélectionner un sous-comité"}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                  {filteredSousComites.length === 0 && (
                    <Text style={styles.warningText}>Aucun sous-comité trouvé pour ce secrétariat</Text>
                  )}
                </View>
              )}

              {/* Période */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Période *</Text>
                <View style={styles.periodeContainer}>
                  <TouchableOpacity
                    style={[styles.pickerButton, styles.periodeButton]}
                    onPress={() => setMoisDebutPickerVisible(true)}
                  >
                    <Text style={selectedMoisDebut ? styles.pickerText : styles.pickerPlaceholder}>
                      {selectedMoisDebut || "De"}
                    </Text>
                    <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                  <Ionicons name="arrow-forward" size={20} color="#9CA3AF" />
                  <TouchableOpacity
                    style={[styles.pickerButton, styles.periodeButton]}
                    onPress={() => setMoisFinPickerVisible(true)}
                  >
                    <Text style={selectedMoisFin ? styles.pickerText : styles.pickerPlaceholder}>
                      {selectedMoisFin || "À"}
                    </Text>
                    <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* File Picker */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Fichier PDF *</Text>
                <TouchableOpacity style={styles.filePickerButton} onPress={handlePickFile}>
                  {selectedFile ? (
                    <View style={styles.selectedFileContainer}>
                      <Ionicons name="document-text" size={24} color="#059669" />
                      <View style={styles.selectedFileInfo}>
                        <Text style={styles.selectedFileName} numberOfLines={1}>
                          {selectedFile.name}
                        </Text>
                        <Text style={styles.selectedFileSize}>{(selectedFile.size / 1024).toFixed(1)} KB</Text>
                      </View>
                      <TouchableOpacity onPress={() => setSelectedFile(null)}>
                        <Ionicons name="close-circle" size={24} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.filePickerContent}>
                      <Ionicons name="cloud-upload" size={32} color="#9CA3AF" />
                      <Text style={styles.filePickerText}>Appuyez pour sélectionner un fichier PDF</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleSubmitRapport}
                disabled={submitting}
              >
                {submitting ? (
                  <View style={styles.submitLoadingContainer}>
                    <ActivityIndicator color="#fff" size="small" />
                    <Text style={styles.submitButtonText}>{uploadingFile ? "Upload en cours..." : "Envoi..."}</Text>
                  </View>
                ) : (
                  <View style={styles.submitContent}>
                    <Ionicons name="checkmark" size={20} color="#fff" />
                    <Text style={styles.submitButtonText}>Soumettre le rapport</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={detailModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.detailModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Détails du Rapport</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            {selectedRapport && (
              <View style={styles.detailContent}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Organe</Text>
                  <Text style={styles.detailValue}>{selectedRapport.organe}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Libellé</Text>
                  <Text style={styles.detailValue}>{selectedRapport.libelle_organe}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Période</Text>
                  <Text style={styles.detailValue}>
                    {selectedRapport.periode_debut} - {selectedRapport.periode_fin}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Fichier</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {selectedRapport.fichier_nom}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Date de création</Text>
                  <Text style={styles.detailValue}>
                    {new Date(selectedRapport.created_at).toLocaleDateString("fr-FR")}
                  </Text>
                </View>

                <View style={styles.detailActions}>
                  <TouchableOpacity
                    style={styles.viewPdfButton}
                    onPress={() => openPdfFile(selectedRapport.fichier_url)}
                  >
                    <Ionicons name="eye" size={20} color="#fff" />
                    <Text style={styles.viewPdfText}>Voir le PDF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => {
                      setDetailModalVisible(false)
                      setDeleteModalVisible(true)
                    }}
                  >
                    <Ionicons name="trash" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={deleteModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModal}>
            <View style={styles.deleteIconContainer}>
              <Ionicons name="warning" size={48} color="#EF4444" />
            </View>
            <Text style={styles.deleteTitle}>Supprimer le rapport ?</Text>
            <Text style={styles.deleteMessage}>
              Cette action est irréversible. Le rapport sera définitivement supprimé.
            </Text>
            <View style={styles.deleteActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setDeleteModalVisible(false)
                  setSelectedRapport(null)
                }}
              >
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmDeleteButton} onPress={handleDeleteRapport}>
                <Text style={styles.confirmDeleteText}>Supprimer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Organe Picker Modal */}
      <PickerModal
        visible={organePickerVisible}
        onClose={() => setOrganePickerVisible(false)}
        title="Sélectionner un organe"
        data={ORGANES}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedOrgane === item && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedOrgane(item)
              setSelectedSecretariat(null) // Reset when organ changes
              setSelectedSousComite(null) // Reset when organ changes
              setOrganePickerVisible(false)
            }}
          >
            <Ionicons
              name={item === "Secrétariat Régional" ? "business" : "people"}
              size={20}
              color={selectedOrgane === item ? "#059669" : "#6B7280"}
            />
            <Text style={[styles.pickerItemText, selectedOrgane === item && styles.pickerItemTextSelected]}>
              {item}
            </Text>
            {selectedOrgane === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item}
      />

      {/* Secretariat Picker Modal */}
      <PickerModal
        visible={secretariatPickerVisible}
        onClose={() => setSecretariatPickerVisible(false)}
        title="Sélectionner un secrétariat"
        data={secretariats}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedSecretariat?.id === item.id && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedSecretariat(item)
              // Trigger fetchSousComites when a secretariat is selected
              if (selectedOrgane === "Sous-comité") {
                fetchSousComites(item.region_secretariat || item.nom_secretariat)
              }
              setSecretariatPickerVisible(false)
            }}
          >
            <Ionicons name="business" size={20} color={selectedSecretariat?.id === item.id ? "#059669" : "#6B7280"} />
            <View style={styles.pickerItemInfo}>
              <Text
                style={[styles.pickerItemText, selectedSecretariat?.id === item.id && styles.pickerItemTextSelected]}
              >
                {item.nom_secretariat}
              </Text>
              <Text style={styles.pickerItemSubtext}>{item.region_secretariat}</Text>
            </View>
            {selectedSecretariat?.id === item.id && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item.id.toString()}
      />

      {/* Sous-comité Picker Modal */}
      <PickerModal
        visible={sousComitePickerVisible}
        onClose={() => setSousComitePickerVisible(false)}
        title="Sélectionner un sous-comité"
        data={filteredSousComites}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedSousComite?.id === item.id && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedSousComite(item)
              setSousComitePickerVisible(false)
            }}
          >
            <Ionicons name="people" size={20} color={selectedSousComite?.id === item.id ? "#059669" : "#6B7280"} />
            <Text style={[styles.pickerItemText, selectedSousComite?.id === item.id && styles.pickerItemTextSelected]}>
              {item.nom_sous_comite}
            </Text>
            {selectedSousComite?.id === item.id && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item.id.toString()}
      />

      {/* Mois Début Picker Modal */}
      <PickerModal
        visible={moisDebutPickerVisible}
        onClose={() => setMoisDebutPickerVisible(false)}
        title="Mois de début"
        data={MOIS}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedMoisDebut === item && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedMoisDebut(item)
              setMoisDebutPickerVisible(false)
            }}
          >
            <Ionicons name="calendar" size={20} color={selectedMoisDebut === item ? "#059669" : "#6B7280"} />
            <Text style={[styles.pickerItemText, selectedMoisDebut === item && styles.pickerItemTextSelected]}>
              {item}
            </Text>
            {selectedMoisDebut === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item}
      />

      {/* Mois Fin Picker Modal */}
      <PickerModal
        visible={moisFinPickerVisible}
        onClose={() => setMoisFinPickerVisible(false)}
        title="Mois de fin"
        data={MOIS}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedMoisFin === item && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedMoisFin(item)
              setMoisFinPickerVisible(false)
            }}
          >
            <Ionicons name="calendar" size={20} color={selectedMoisFin === item ? "#059669" : "#6B7280"} />
            <Text style={[styles.pickerItemText, selectedMoisFin === item && styles.pickerItemTextSelected]}>
              {item}
            </Text>
            {selectedMoisFin === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item}
      />

      <PickerModal
        visible={filterMonthPickerVisible}
        onClose={() => setFilterMonthPickerVisible(false)}
        title="Filtrer par mois de fin"
        data={MOIS}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedFilterMonth === item && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedFilterMonth(item)
              setFilterMonthPickerVisible(false)
            }}
          >
            <Ionicons name="calendar" size={20} color={selectedFilterMonth === item ? "#059669" : "#6B7280"} />
            <Text style={[styles.pickerItemText, selectedFilterMonth === item && styles.pickerItemTextSelected]}>
              {item}
            </Text>
            {selectedFilterMonth === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F2FFF7",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F2FFF7",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#059669",
    fontWeight: "500",
  },

  // Notifications
  notificationsContainer: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 1000,
  },
  notification: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  notificationSuccess: {
    backgroundColor: "#059669",
  },
  notificationError: {
    backgroundColor: "#EF4444",
  },
  notificationInfo: {
    backgroundColor: "#3B82F6",
  },
  notificationText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
    flex: 1,
  },

  // Header
  header: {
    backgroundColor: "#059669",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
  },
  addButton: {
    width: 44,
    height: 44,
    backgroundColor: "#fff",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  // Stats
  statsContainer: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  statCardActive: {
    backgroundColor: "#007AFF",
    borderWidth: 2,
    borderColor: "#0056b3",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },
  statLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },

  // Search
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    fontSize: 15,
    color: "#1F2937",
  },
  viewToggle: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  viewButton: {
    padding: 12,
  },
  viewButtonActive: {
    backgroundColor: "#D1FAE5",
  },

  filterContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#059669",
    gap: 6,
  },
  filterButtonActive: {
    backgroundColor: "#059669",
  },
  filterButtonText: {
    color: "#059669",
    fontSize: 14,
    fontWeight: "500",
  },
  filterButtonTextActive: {
    color: "#fff",
  },
  clearFilterButton: {
    padding: 4,
  },

  // List
  listContainer: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
  },
  rapportCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  rapportCardGrid: {
    flex: 1,
    flexDirection: "column",
    marginHorizontal: 4,
    alignItems: "flex-start",
  },
  rapportIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  rapportInfo: {
    flex: 1,
  },
  rapportTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  rapportOrgane: {
    fontSize: 13,
    color: "#059669",
    fontWeight: "500",
    marginBottom: 2,
  },
  rapportPeriode: {
    fontSize: 12,
    color: "#6B7280",
  },
  pdfButton: {
    width: 40,
    height: 40,
    backgroundColor: "#059669",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  // Empty
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 8,
    paddingHorizontal: 40,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#F2FFF7",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 34,
    maxHeight: "95%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
  },

  // Form
  formContainer: {
    gap: 16,
  },
  formGroup: {
    gap: 8,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  readonlyInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  readonlyText: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "500",
  },
  pickerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pickerText: {
    fontSize: 15,
    color: "#1F2937",
    fontWeight: "500",
  },
  pickerPlaceholder: {
    fontSize: 15,
    color: "#9CA3AF",
  },
  periodeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  periodeButton: {
    flex: 1,
  },
  warningText: {
    fontSize: 12,
    color: "#F59E0B",
    fontStyle: "italic",
  },

  // File Picker
  filePickerButton: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#D1D5DB",
    padding: 20,
  },
  filePickerContent: {
    alignItems: "center",
    gap: 8,
  },
  filePickerText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  selectedFileContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  selectedFileInfo: {
    flex: 1,
  },
  selectedFileName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  selectedFileSize: {
    fontSize: 12,
    color: "#6B7280",
  },

  // Submit
  submitButton: {
    backgroundColor: "#059669",
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  submitButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  submitLoadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  submitContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },

  // Picker Modal
  pickerModal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "70%",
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
    color: "#1F2937",
  },
  pickerList: {
    paddingHorizontal: 16,
  },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 12,
  },
  pickerItemSelected: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    marginVertical: 4,
  },
  pickerItemInfo: {
    flex: 1,
  },
  pickerItemText: {
    fontSize: 15,
    color: "#374151",
    fontWeight: "500",
    flex: 1,
  },
  pickerItemTextSelected: {
    color: "#059669",
    fontWeight: "600",
  },
  pickerItemSubtext: {
    fontSize: 12,
    color: "#9CA3AF",
  },

  // Detail Modal
  detailModal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 34,
  },
  detailContent: {
    gap: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  detailLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
    maxWidth: "60%",
    textAlign: "right",
  },
  detailActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  viewPdfButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#059669",
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  viewPdfText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  deleteButton: {
    width: 48,
    height: 48,
    backgroundColor: "#EF4444",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },

  // Delete Modal
  deleteModal: {
    backgroundColor: "#fff",
    borderRadius: 24,
    margin: 20,
    padding: 24,
    alignItems: "center",
  },
  deleteIconContainer: {
    width: 80,
    height: 80,
    backgroundColor: "#FEE2E2",
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  deleteTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
  },
  deleteMessage: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  deleteActions: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  cancelButton: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#374151",
    fontSize: 15,
    fontWeight: "600",
  },
  confirmDeleteButton: {
    flex: 1,
    backgroundColor: "#EF4444",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
  },
  confirmDeleteText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
})
