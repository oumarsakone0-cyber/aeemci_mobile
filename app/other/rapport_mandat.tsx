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

const { width } = Dimensions.get("window")
const API_BASE_URL = "https://sogetrag.com/apistage"
const SECRETARIATS_API_URL = "https://sogetrag.com/apistage/mes_secretariats_api.php"
const SOUS_COMITES_API_URL = "https://sogetrag.com/apistage/sous-comites-api.php"
const BILANS_API_URL = `${API_BASE_URL}/bilans-mandat-api.php`

// Types
interface BilanMandat {
  id: number
  matricule: string
  organe: string
  libelle_organe: string
  secretariat_id?: number
  sous_comite_id?: number
  mandat_debut: string
  mandat_fin: string
  date_ago: string
  matricule_nouveau_president: string
  matricule_president_sortant: string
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
  secretariat?: string
}

interface Notification {
  id: string
  type: "success" | "error" | "info"
  message: string
}

// Génère les années de 2015 à l'année courante + 5
const currentYear = new Date().getFullYear()
const ANNEES = Array.from({ length: currentYear - 2015 + 6 }, (_, i) => (2015 + i).toString())

const ORGANES = ["Secrétariat Régional", "Sous-comité"]

// Fonction pour formater le matricule automatiquement (XXX-XXX-XX-XXX)
const formatMatricule = (value: string): string => {
  // Supprimer tout ce qui n'est pas alphanumérique
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "")

  // Appliquer le format XXX-XXX-XX-XXX
  let formatted = ""
  for (let i = 0; i < cleaned.length && i < 11; i++) {
    if (i === 3 || i === 6 || i === 8) {
      formatted += "-"
    }
    formatted += cleaned[i]
  }

  return formatted
}

// Simulated cloudinary upload
const uploadToCloudinary = async (uri: string, type: string): Promise<string | null> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(`https://res.cloudinary.com/demo/raw/upload/v${Date.now()}/bilan_${Date.now()}.pdf`)
    }, 2000)
  })
}

export default function BilanMandatScreen() {
  const insets = useSafeAreaInsets()

  // State
  const [bilans, setBilans] = useState<BilanMandat[]>([])
  const [secretariats, setSecretariats] = useState<Secretariat[]>([])
  const [sousComites, setSousComites] = useState<SousComite[]>([])
  const [filteredSousComites, setFilteredSousComites] = useState<SousComite[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [viewMode, setViewMode] = useState<"list" | "grid">("list")
  const [userMatricule, setUserMatricule] = useState<string>("")
  const [selectedFilterYear, setSelectedFilterYear] = useState<string | null>(null)
  const [filterYearPickerVisible, setFilterYearPickerVisible] = useState(false)
  const [selectedFilterOrgane, setSelectedFilterOrgane] = useState<string | null>(null)

  // Modal states
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [organePickerVisible, setOrganePickerVisible] = useState(false)
  const [secretariatPickerVisible, setSecretariatPickerVisible] = useState(false)
  const [sousComitePickerVisible, setSousComitePickerVisible] = useState(false)
  const [anneeDebutPickerVisible, setAnneeDebutPickerVisible] = useState(false)
  const [anneeFinPickerVisible, setAnneeFinPickerVisible] = useState(false)
  const [dateAgoPickerVisible, setDateAgoPickerVisible] = useState(false)

  // Form states
  const [selectedOrgane, setSelectedOrgane] = useState<string>("")
  const [selectedSecretariat, setSelectedSecretariat] = useState<Secretariat | null>(null)
  const [selectedSousComite, setSelectedSousComite] = useState<SousComite | null>(null)
  const [selectedAnneeDebut, setSelectedAnneeDebut] = useState<string>("")
  const [selectedAnneeFin, setSelectedAnneeFin] = useState<string>("")
  const [dateAgo, setDateAgo] = useState<string>("")
  const [matriculeNouveauPresident, setMatriculeNouveauPresident] = useState<string>("")
  const [matriculePresidentSortant, setMatriculePresidentSortant] = useState<string>("")
  const [selectedFile, setSelectedFile] = useState<{ name: string; uri: string; size: number } | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Selected bilan for detail/delete
  const [selectedBilan, setSelectedBilan] = useState<BilanMandat | null>(null)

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
      const secretariatNameClean = selectedSecretariat.nom_secretariat
        ?.replace(/^SR\s+/i, "")
        ?.toLowerCase()
        ?.trim()

      const filtered = sousComites.filter((sc) => {
        const scSecretariatClean = sc.secretariat?.toLowerCase()?.trim()
        return scSecretariatClean === secretariatNameClean
      })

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
      await Promise.all([fetchBilans(), fetchSecretariats(), fetchSousComites()])
    } catch (error) {
      showNotification("error", "Erreur lors du chargement des données")
    }
    setLoading(false)
  }

  const fetchBilans = async () => {
    try {
      const response = await fetch(`${BILANS_API_URL}?action=list`)
      const data = await response.json()
      if (Array.isArray(data)) {
        setBilans(data)
      }
    } catch (error) {
      console.error("Erreur fetch bilans:", error)
    }
  }

  const fetchSecretariats = async () => {
    try {
      const response = await fetch(`${SECRETARIATS_API_URL}?action=list&t=${Date.now()}`, {
        method: "GET",
        headers: { Accept: "application/json" },
      })
      const data = await response.json()
      if (Array.isArray(data)) {
        setSecretariats(data)
      }
    } catch (error) {
      console.error("Erreur fetch secretariats:", error)
    }
  }

  const fetchSousComites = async () => {
    try {
      const url = `${SOUS_COMITES_API_URL}?action=listall&r=${Math.random()}`
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
      })
      const data = await response.json()
      if (Array.isArray(data)) {
        setSousComites(data)
      }
    } catch (error) {
      console.error("Erreur fetch sous-comités:", error)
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

  // Submit bilan
  const handleSubmitBilan = async () => {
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

    if (!selectedAnneeDebut || !selectedAnneeFin) {
      showNotification("error", "Veuillez sélectionner le mandat (années)")
      return
    }

    if (!dateAgo) {
      showNotification("error", "Veuillez entrer la date d'AGO")
      return
    }

    if (!matriculeNouveauPresident || matriculeNouveauPresident.length < 14) {
      showNotification("error", "Veuillez entrer le matricule du nouveau président (format: XXX-XXX-XX-XXX)")
      return
    }

    if (!matriculePresidentSortant || matriculePresidentSortant.length < 14) {
      showNotification("error", "Veuillez entrer le matricule du président sortant (format: XXX-XXX-XX-XXX)")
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

      const bilanData = {
        matricule: userMatricule,
        organe: selectedOrgane,
        libelle_organe: libelleOrgane,
        secretariat_id: selectedSecretariat?.id,
        sous_comite_id: selectedOrgane === "Sous-comité" ? selectedSousComite?.id : null,
        mandat_debut: selectedAnneeDebut,
        mandat_fin: selectedAnneeFin,
        date_ago: dateAgo,
        matricule_nouveau_president: matriculeNouveauPresident,
        matricule_president_sortant: matriculePresidentSortant,
        fichier_url: fileUrl,
        fichier_nom: selectedFile.name,
      }

      const response = await fetch(`${BILANS_API_URL}?action=create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bilanData),
      })

      const result = await response.json()

      if (result.error) {
        showNotification("error", result.error)
      } else {
        showNotification("success", "Bilan de mandat ajouté avec succès")

        const newBilan: BilanMandat = {
          id: result.id || Date.now(),
          matricule: userMatricule,
          organe: selectedOrgane,
          libelle_organe: libelleOrgane || "",
          secretariat_id: selectedSecretariat?.id,
          sous_comite_id: selectedOrgane === "Sous-comité" ? selectedSousComite?.id : undefined,
          mandat_debut: selectedAnneeDebut,
          mandat_fin: selectedAnneeFin,
          date_ago: dateAgo,
          matricule_nouveau_president: matriculeNouveauPresident,
          matricule_president_sortant: matriculePresidentSortant,
          fichier_url: fileUrl,
          fichier_nom: selectedFile.name,
          created_at: new Date().toISOString(),
        }

        setBilans((prevBilans) => [newBilan, ...prevBilans])

        resetForm()
        setAddModalVisible(false)
      }
    } catch (error) {
      console.error("Erreur création bilan:", error)
      showNotification("error", "Erreur lors de la création du bilan")
    }

    setSubmitting(false)
  }

  const handleDeleteBilan = async () => {
    if (!selectedBilan) return

    try {
      const response = await fetch(`${BILANS_API_URL}?action=delete&id=${selectedBilan.id}`, {
        method: "DELETE",
      })
      const result = await response.json()

      if (result.success) {
        showNotification("success", "Bilan supprimé avec succès")
        setBilans((prev) => prev.filter((b) => b.id !== selectedBilan.id))
        setDeleteModalVisible(false)
        setSelectedBilan(null)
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
    setSelectedAnneeDebut("")
    setSelectedAnneeFin("")
    setDateAgo("")
    setMatriculeNouveauPresident("")
    setMatriculePresidentSortant("")
    setSelectedFile(null)
  }

  // Filter bilans
  const filteredBilans = bilans.filter((b) => {
    const query = searchQuery.toLowerCase()
    const matchesSearch =
      b.libelle_organe?.toLowerCase().includes(query) ||
      b.organe?.toLowerCase().includes(query) ||
      b.mandat_debut?.toLowerCase().includes(query) ||
      b.mandat_fin?.toLowerCase().includes(query) ||
      b.matricule_nouveau_president?.toLowerCase().includes(query) ||
      b.matricule_president_sortant?.toLowerCase().includes(query)

    // Filter by selected year (mandat_fin)
    const matchesYear = selectedFilterYear ? b.mandat_fin === selectedFilterYear : true

    // Filter by organe type (SR or SC)
    const matchesOrgane = selectedFilterOrgane ? b.organe === selectedFilterOrgane : true

    return matchesSearch && matchesYear && matchesOrgane
  })

  // Stats
  const stats = {
    total: bilans.length,
    secretariats: bilans.filter((b) => b.organe === "Secrétariat Régional").length,
    sousComites: bilans.filter((b) => b.organe === "Sous-comité").length,
  }

  // Format date for display
  const formatDateDisplay = (dateString: string) => {
    if (!dateString) return ""
    const date = new Date(dateString)
    return date.toLocaleDateString("fr-FR")
  }

  // Render bilan item
  const renderBilanItem = ({ item }: { item: BilanMandat }) => (
    <TouchableOpacity
      style={[styles.bilanCard, viewMode === "grid" && styles.bilanCardGrid]}
      onPress={() => {
        setSelectedBilan(item)
        setDetailModalVisible(true)
      }}
      activeOpacity={0.7}
    >
      <View style={styles.bilanIconContainer}>
        <Ionicons name={item.organe === "Secrétariat Régional" ? "business" : "people"} size={24} color="#059669" />
      </View>
      <View style={styles.bilanInfo}>
        <Text style={styles.bilanTitle} numberOfLines={1}>
          {item.libelle_organe}
        </Text>
        <Text style={styles.bilanOrgane}>{item.organe}</Text>
        <Text style={styles.bilanMandat}>
          Mandat: {item.mandat_debut} - {item.mandat_fin}
        </Text>
        <Text style={styles.bilanAgo}>AGO: {formatDateDisplay(item.date_ago)}</Text>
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
            <Text style={styles.headerTitle}>Bilans de Mandat</Text>
            <Text style={styles.headerSubtitle}>Gérez vos bilans de mandat</Text>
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
            placeholder="Rechercher un bilan..."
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

      {/* Filter by Year */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterButton, selectedFilterYear && styles.filterButtonActive]}
          onPress={() => setFilterYearPickerVisible(true)}
        >
          <Ionicons name="calendar-outline" size={18} color={selectedFilterYear ? "#fff" : "#059669"} />
          <Text style={[styles.filterButtonText, selectedFilterYear && styles.filterButtonTextActive]}>
            {selectedFilterYear || "Filtrer par année"}
          </Text>
          <Ionicons name="chevron-down" size={16} color={selectedFilterYear ? "#fff" : "#059669"} />
        </TouchableOpacity>
        {selectedFilterYear && (
          <TouchableOpacity style={styles.clearFilterButton} onPress={() => setSelectedFilterYear(null)}>
            <Ionicons name="close-circle" size={20} color="#EF4444" />
          </TouchableOpacity>
        )}
      </View>

      {/* Bilans List */}
      <Animated.View style={[styles.listContainer, { opacity: fadeAnim }]}>
        <FlatList
          data={filteredBilans}
          renderItem={renderBilanItem}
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
              <Text style={styles.emptyText}>Aucun bilan trouvé</Text>
              <Text style={styles.emptySubtext}>Ajoutez votre premier bilan en appuyant sur le bouton +</Text>
            </View>
          }
        />
      </Animated.View>

      {/* Add Modal */}
      <Modal visible={addModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 10 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nouveau Bilan de Mandat</Text>
              <TouchableOpacity
                onPress={() => {
                  resetForm()
                  setAddModalVisible(false)
                }}
              >
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={[1]}
              renderItem={() => (
                <View style={styles.formContainer}>
                  {/* Matricule (readonly) */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Matricule</Text>
                    <View style={styles.readonlyInput}>
                      <Text style={styles.readonlyText}>{userMatricule || "Non connecté"}</Text>
                    </View>
                  </View>

                  {/* Organe Selector */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Organe *</Text>
                    <TouchableOpacity style={styles.selector} onPress={() => setOrganePickerVisible(true)}>
                      <Text style={selectedOrgane ? styles.selectorText : styles.selectorPlaceholder}>
                        {selectedOrgane || "Sélectionner un organe"}
                      </Text>
                      <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
                    </TouchableOpacity>
                  </View>

                  {/* Secretariat Selector */}
                  {selectedOrgane && (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Secrétariat Régional *</Text>
                      <TouchableOpacity style={styles.selector} onPress={() => setSecretariatPickerVisible(true)}>
                        <Text style={selectedSecretariat ? styles.selectorText : styles.selectorPlaceholder}>
                          {selectedSecretariat?.nom_secretariat || "Sélectionner un secrétariat"}
                        </Text>
                        <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Sous-comité Selector */}
                  {selectedOrgane === "Sous-comité" && selectedSecretariat && (
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Sous-comité *</Text>
                      <TouchableOpacity style={styles.selector} onPress={() => setSousComitePickerVisible(true)}>
                        <Text style={selectedSousComite ? styles.selectorText : styles.selectorPlaceholder}>
                          {selectedSousComite?.nom_sous_comite || "Sélectionner un sous-comité"}
                        </Text>
                        <Ionicons name="chevron-down" size={20} color="#9CA3AF" />
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Mandat (Années) */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Mandat *</Text>
                    <View style={styles.periodContainer}>
                      <TouchableOpacity
                        style={[styles.periodSelector, { flex: 1 }]}
                        onPress={() => setAnneeDebutPickerVisible(true)}
                      >
                        <Text style={selectedAnneeDebut ? styles.selectorText : styles.selectorPlaceholder}>
                          {selectedAnneeDebut || "De (année)"}
                        </Text>
                        <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
                      </TouchableOpacity>
                      <Text style={styles.periodSeparator}>à</Text>
                      <TouchableOpacity
                        style={[styles.periodSelector, { flex: 1 }]}
                        onPress={() => setAnneeFinPickerVisible(true)}
                      >
                        <Text style={selectedAnneeFin ? styles.selectorText : styles.selectorPlaceholder}>
                          {selectedAnneeFin || "À (année)"}
                        </Text>
                        <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Date AGO */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Date d'AGO *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="AAAA-MM-JJ (ex: 2024-06-15)"
                      placeholderTextColor="#9CA3AF"
                      value={dateAgo}
                      onChangeText={setDateAgo}
                    />
                  </View>

                  {/* Matricule Nouveau Président */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Matricule du Nouveau Président *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="XXX-XXX-XX-XXX"
                      placeholderTextColor="#9CA3AF"
                      value={matriculeNouveauPresident}
                      onChangeText={(text) => setMatriculeNouveauPresident(formatMatricule(text))}
                      autoCapitalize="characters"
                      maxLength={14}
                    />
                  </View>

                  {/* Matricule Président Sortant */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Matricule du Président Sortant *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="XXX-XXX-XX-XXX"
                      placeholderTextColor="#9CA3AF"
                      value={matriculePresidentSortant}
                      onChangeText={(text) => setMatriculePresidentSortant(formatMatricule(text))}
                      autoCapitalize="characters"
                      maxLength={14}
                    />
                  </View>

                  {/* File Upload */}
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Fichier PDF *</Text>
                    <TouchableOpacity style={styles.fileUploadButton} onPress={handlePickFile}>
                      <Ionicons name="cloud-upload-outline" size={24} color="#059669" />
                      <Text style={styles.fileUploadText}>
                        {selectedFile ? selectedFile.name : "Sélectionner un fichier PDF"}
                      </Text>
                    </TouchableOpacity>
                    {selectedFile && (
                      <View style={styles.selectedFileInfo}>
                        <Ionicons name="document" size={16} color="#059669" />
                        <Text style={styles.selectedFileName} numberOfLines={1}>
                          {selectedFile.name}
                        </Text>
                        <Text style={styles.selectedFileSize}>({(selectedFile.size / 1024).toFixed(1)} Ko)</Text>
                        <TouchableOpacity onPress={() => setSelectedFile(null)}>
                          <Ionicons name="close-circle" size={18} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  {/* Submit Button */}
                  <TouchableOpacity
                    style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                    onPress={handleSubmitBilan}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <View style={styles.submittingContainer}>
                        <ActivityIndicator size="small" color="#fff" />
                        <Text style={styles.submitButtonText}>
                          {uploadingFile ? "Upload en cours..." : "Envoi en cours..."}
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.submitButtonText}>Soumettre le bilan</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
              keyExtractor={() => "form"}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={detailModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.detailModalContent, { paddingTop: insets.top + 10 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Détails du Bilan</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            {selectedBilan && (
              <FlatList
                data={[1]}
                renderItem={() => (
                  <View style={styles.detailContainer}>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Organe</Text>
                      <Text style={styles.detailValue}>{selectedBilan.organe}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Libellé</Text>
                      <Text style={styles.detailValue}>{selectedBilan.libelle_organe}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Mandat</Text>
                      <Text style={styles.detailValue}>
                        {selectedBilan.mandat_debut} - {selectedBilan.mandat_fin}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Date AGO</Text>
                      <Text style={styles.detailValue}>{formatDateDisplay(selectedBilan.date_ago)}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Nouveau Président</Text>
                      <Text style={styles.detailValue}>{selectedBilan.matricule_nouveau_president}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Président Sortant</Text>
                      <Text style={styles.detailValue}>{selectedBilan.matricule_president_sortant}</Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Fichier</Text>
                      <TouchableOpacity onPress={() => openPdfFile(selectedBilan.fichier_url)}>
                        <Text style={[styles.detailValue, styles.linkText]}>{selectedBilan.fichier_nom}</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Créé le</Text>
                      <Text style={styles.detailValue}>
                        {new Date(selectedBilan.created_at).toLocaleDateString("fr-FR")}
                      </Text>
                    </View>

                    <View style={styles.detailActions}>
                      <TouchableOpacity
                        style={styles.openPdfButton}
                        onPress={() => openPdfFile(selectedBilan.fichier_url)}
                      >
                        <Ionicons name="document-text" size={20} color="#fff" />
                        <Text style={styles.openPdfButtonText}>Ouvrir le PDF</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => {
                          setDetailModalVisible(false)
                          setDeleteModalVisible(true)
                        }}
                      >
                        <Ionicons name="trash" size={20} color="#fff" />
                        <Text style={styles.deleteButtonText}>Supprimer</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
                keyExtractor={() => "detail"}
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={deleteModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModal}>
            <Ionicons name="warning" size={48} color="#EF4444" />
            <Text style={styles.deleteModalTitle}>Confirmer la suppression</Text>
            <Text style={styles.deleteModalText}>
              Êtes-vous sûr de vouloir supprimer ce bilan ? Cette action est irréversible.
            </Text>
            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.cancelDeleteButton}
                onPress={() => {
                  setDeleteModalVisible(false)
                  setSelectedBilan(null)
                }}
              >
                <Text style={styles.cancelDeleteButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmDeleteButton} onPress={handleDeleteBilan}>
                <Text style={styles.confirmDeleteButtonText}>Supprimer</Text>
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
            style={styles.pickerItem}
            onPress={() => {
              setSelectedOrgane(item)
              setSelectedSecretariat(null)
              setSelectedSousComite(null)
              setOrganePickerVisible(false)
            }}
          >
            <Ionicons name={item === "Secrétariat Régional" ? "business" : "people"} size={20} color="#059669" />
            <Text style={styles.pickerItemText}>{item}</Text>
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
            style={styles.pickerItem}
            onPress={() => {
              setSelectedSecretariat(item)
              setSecretariatPickerVisible(false)
            }}
          >
            <Ionicons name="business" size={20} color="#059669" />
            <View style={styles.pickerItemContent}>
              <Text style={styles.pickerItemText}>{item.nom_secretariat}</Text>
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
            style={styles.pickerItem}
            onPress={() => {
              setSelectedSousComite(item)
              setSousComitePickerVisible(false)
            }}
          >
            <Ionicons name="people" size={20} color="#059669" />
            <Text style={styles.pickerItemText}>{item.nom_sous_comite}</Text>
            {selectedSousComite?.id === item.id && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item.id.toString()}
      />

      {/* Année Début Picker Modal */}
      <PickerModal
        visible={anneeDebutPickerVisible}
        onClose={() => setAnneeDebutPickerVisible(false)}
        title="Année de début du mandat"
        data={ANNEES}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.pickerItem}
            onPress={() => {
              setSelectedAnneeDebut(item)
              setAnneeDebutPickerVisible(false)
            }}
          >
            <Text style={styles.pickerItemText}>{item}</Text>
            {selectedAnneeDebut === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item}
      />

      {/* Année Fin Picker Modal */}
      <PickerModal
        visible={anneeFinPickerVisible}
        onClose={() => setAnneeFinPickerVisible(false)}
        title="Année de fin du mandat"
        data={ANNEES}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.pickerItem}
            onPress={() => {
              setSelectedAnneeFin(item)
              setAnneeFinPickerVisible(false)
            }}
          >
            <Text style={styles.pickerItemText}>{item}</Text>
            {selectedAnneeFin === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item}
      />

      {/* Filter Year Picker Modal */}
      <PickerModal
        visible={filterYearPickerVisible}
        onClose={() => setFilterYearPickerVisible(false)}
        title="Filtrer par année de fin"
        data={ANNEES}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.pickerItem}
            onPress={() => {
              setSelectedFilterYear(item)
              setFilterYearPickerVisible(false)
            }}
          >
            <Text style={styles.pickerItemText}>{item}</Text>
            {selectedFilterYear === item && <Ionicons name="checkmark" size={20} color="#059669" />}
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
    backgroundColor: "#F3F4F6",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  loadingText: {
    marginTop: 10,
    color: "#6B7280",
    fontSize: 16,
  },
  notificationsContainer: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 1000,
  },
  notification: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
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
    marginLeft: 8,
    fontSize: 14,
    flex: 1,
  },
  header: {
    backgroundColor: "#059669",
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#D1FAE5",
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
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
    backgroundColor: "#fff",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },
  statLabel: {
    fontSize: 12,
    color: "#D1FAE5",
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: "#374151",
  },
  viewToggle: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 8,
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
    paddingHorizontal: 16,
    paddingBottom: 12,
    alignItems: "center",
    gap: 8,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  },
  filterButtonTextActive: {
    color: "#fff",
  },
  clearFilterButton: {
    padding: 4,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
  },
  bilanCard: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  bilanCardGrid: {
    flex: 1,
    marginHorizontal: 4,
    flexDirection: "column",
    alignItems: "flex-start",
  },
  bilanIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#D1FAE5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  bilanInfo: {
    flex: 1,
  },
  bilanTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  bilanOrgane: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  bilanMandat: {
    fontSize: 12,
    color: "#059669",
    marginTop: 4,
  },
  bilanAgo: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
  },
  pdfButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#059669",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 48,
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
    marginTop: 8,
    textAlign: "center",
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
    maxHeight: "90%",
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  formContainer: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: "#374151",
    marginBottom: 8,
  },
  readonlyInput: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  readonlyText: {
    fontSize: 16,
    color: "#6B7280",
  },
  selector: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  selectorText: {
    fontSize: 16,
    color: "#111827",
  },
  selectorPlaceholder: {
    fontSize: 16,
    color: "#9CA3AF",
  },
  textInput: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    fontSize: 16,
    color: "#111827",
  },
  periodContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  periodSelector: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  periodSeparator: {
    fontSize: 16,
    color: "#6B7280",
  },
  fileUploadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    paddingVertical: 20,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
  },
  fileUploadText: {
    marginLeft: 8,
    fontSize: 16,
    color: "#6B7280",
  },
  selectedFileInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    padding: 8,
    backgroundColor: "#D1FAE5",
    borderRadius: 6,
  },
  selectedFileName: {
    flex: 1,
    marginLeft: 6,
    fontSize: 14,
    color: "#059669",
  },
  selectedFileSize: {
    fontSize: 12,
    color: "#6B7280",
    marginRight: 8,
  },
  submitButton: {
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 10,
  },
  submitButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  submittingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
    paddingBottom: 24,
  },
  detailContainer: {
    padding: 20,
  },
  detailRow: {
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 16,
    color: "#111827",
    fontWeight: "500",
  },
  linkText: {
    color: "#059669",
    textDecorationLine: "underline",
  },
  detailActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  openPdfButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#059669",
    borderRadius: 8,
    paddingVertical: 14,
    gap: 8,
  },
  openPdfButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  deleteButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF4444",
    borderRadius: 8,
    paddingVertical: 14,
    gap: 8,
  },
  deleteButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  deleteModal: {
    backgroundColor: "#fff",
    marginHorizontal: 32,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
  },
  deleteModalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginTop: 16,
  },
  deleteModalText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
  },
  deleteModalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
  cancelDeleteButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  cancelDeleteButtonText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "500",
  },
  confirmDeleteButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#EF4444",
    alignItems: "center",
  },
  confirmDeleteButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "500",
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  pickerList: {
    padding: 8,
  },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 8,
  },
  pickerItemContent: {
    flex: 1,
    marginLeft: 12,
  },
  pickerItemText: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
    marginLeft: 12,
  },
  pickerItemSubtext: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
})
