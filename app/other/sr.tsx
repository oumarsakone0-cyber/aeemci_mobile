"use client"

import { Ionicons } from "@expo/vector-icons"
import { useCallback, useEffect, useState } from "react"
import {
    ActivityIndicator,
    Dimensions,
    FlatList,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"

const { width } = Dimensions.get("window")

// Types
interface Secretariat {
  id: number
  nom_secretariat: string
  sr: string
  contact_sr: string
  region_secretariat: string
  matricule_sr?: string
  created_at: string
}

interface Notification {
  id: number
  message: string
  type: "success" | "error" | "warning" | "info"
  timestamp: number
}

interface FoundUser {
  nom: string
  prenom?: string
  telephone?: string
  contact?: string
  matricule?: string
  ville?: string
  region?: string
}

// API URLs
const API_BASE_URL = "https://sogetrag.com/apistage/mes_secretariats_api.php"
const ORGANES_API_URL = "https://sogetrag.com/api/organes-api.php"

// Simulated user store (replace with your actual store)
const userStore = {
  user: {
    id: 123,
    nom: "DOGRO",
    email: "test@example.com",
    secretariat_id: "USER123",
  },
}

export default function SecretariatsListScreen() {
  // State
  const [secretariats, setSecretariats] = useState<Secretariat[]>([])
  const [filteredSecretariats, setFilteredSecretariats] = useState<Secretariat[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [viewMode, setViewMode] = useState<"list" | "grid">("list")

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showMenuModal, setShowMenuModal] = useState(false)
  const [selectedSecretariat, setSelectedSecretariat] = useState<Secretariat | null>(null)

  // Two-step form states
  const [currentStep, setCurrentStep] = useState(1)
  const [matriculeInput, setMatriculeInput] = useState("")
  const [isVerifying, setIsVerifying] = useState(false)
  const [verificationError, setVerificationError] = useState("")
  const [foundUser, setFoundUser] = useState<FoundUser | null>(null)

  // Form states
  const [formData, setFormData] = useState({
    id: 0,
    nom_secretariat: "",
    secretaire_regional: "",
    contact_sr: "",
    region_secretariat: "",
    matricule_sr: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([])

  const formatMatricule = (text: string) => {
    // Supprimer tous les caractères non alphanumériques
    const cleaned = text.replace(/[^A-Z0-9]/gi, "").toUpperCase()

    // Appliquer le format XXX-XXX-XX-XXX
    let formatted = ""
    if (cleaned.length > 0) formatted += cleaned.substring(0, 3)
    if (cleaned.length > 3) formatted += "-" + cleaned.substring(3, 6)
    if (cleaned.length > 6) formatted += "-" + cleaned.substring(6, 8)
    if (cleaned.length > 8) formatted += "-" + cleaned.substring(8, 11)

    return formatted
  }

  // Load secretariats
  const loadSecretariats = async () => {
    try {
      const url = `${API_BASE_URL}?action=list&t=${Date.now()}`
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
      })

      if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`)

      const data = await response.json()

      if (Array.isArray(data)) {
        const mapped = data.map((sec: any) => ({
          id: sec.id,
          nom_secretariat: sec.nom_secretariat,
          sr: sec.sr || "Non défini",
          contact_sr: sec.contact_sr || "Non défini",
          region_secretariat: sec.region_secretariat || "Non défini",
          matricule_sr: sec.matricule_sr || "",
          created_at: sec.created_at || new Date().toISOString(),
        }))
        setSecretariats(mapped)
        setFilteredSecretariats(mapped)
        addNotification(`${mapped.length} secrétariat(s) chargé(s)`, "success")
      }
    } catch (error) {
      console.error("Erreur chargement:", error)
      addNotification("Erreur lors du chargement", "error")
    } finally {
      setIsLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadSecretariats()
  }, [])

  // Search filter
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredSecretariats(secretariats)
    } else {
      const query = searchQuery.toLowerCase()
      const filtered = secretariats.filter(
        (sec) =>
          sec.nom_secretariat?.toLowerCase().includes(query) ||
          sec.sr?.toLowerCase().includes(query) ||
          sec.contact_sr?.toLowerCase().includes(query) ||
          sec.region_secretariat?.toLowerCase().includes(query),
      )
      setFilteredSecretariats(filtered)
    }
  }, [searchQuery, secretariats])

  // Notifications
  const addNotification = (message: string, type: Notification["type"] = "success") => {
    const id = Date.now() + Math.random()
    const notification: Notification = { id, message, type, timestamp: Date.now() }
    setNotifications((prev) => [...prev, notification])
    setTimeout(() => removeNotification(id), 4000)
  }

  const removeNotification = (id: number) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }

  // Verify matricule (Step 1)
  const verifyMatricule = async () => {
    if (!matriculeInput.trim()) {
      setVerificationError("Veuillez saisir un matricule")
      return
    }

    setIsVerifying(true)
    setVerificationError("")

    try {
      const response = await fetch(`${ORGANES_API_URL}?action=get_user_by_matricule2`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricule: matriculeInput.trim() }),
      })

      if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`)

      const data = await response.json()

      if (data.success && data.user) {
        setFoundUser(data.user)
        const nomComplet = data.user.nom + (data.user.prenom ? " " + data.user.prenom : "")
        const ville = data.user.ville || data.user.region || ""
        const nomSecretariat = ville ? `SR ${ville.toUpperCase()}` : ""

        setFormData({
          id: 0,
          nom_secretariat: nomSecretariat,
          secretaire_regional: nomComplet,
          contact_sr: data.user.telephone || data.user.contact || "",
          region_secretariat: ville,
          matricule_sr: data.user.matricule || matriculeInput.trim(),
        })

        setCurrentStep(2)
        addNotification("Informations récupérées avec succès", "success")
      } else {
        setVerificationError(data.message || "Aucun utilisateur trouvé avec ce matricule")
      }
    } catch (error) {
      console.error("Erreur vérification:", error)
      setVerificationError("Erreur lors de la vérification du matricule")
    } finally {
      setIsVerifying(false)
    }
  }

  // Submit form
  const submitForm = async () => {
    if (
      !formData.nom_secretariat ||
      !formData.secretaire_regional ||
      !formData.contact_sr ||
      !formData.region_secretariat ||
      !formData.matricule_sr
    ) {
      addNotification("Veuillez remplir tous les champs obligatoires", "error")
      return
    }

    setIsSubmitting(true)

    try {
      const isEdit = showEditModal
      const action = isEdit ? "update" : "create"
      const url = isEdit ? `${API_BASE_URL}?action=${action}&id=${formData.id}` : `${API_BASE_URL}?action=${action}`

      const payload = { ...formData, user_id: userStore.user.id }
      if (isEdit) delete (payload as any).id

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const result = await response.json()

      if (response.ok && (result.success === true || result.id || result.nom_secretariat)) {
        addNotification(isEdit ? "Secrétariat modifié" : "Secrétariat ajouté", "success")
        closeModal()
        loadSecretariats()
      } else {
        addNotification(result.message || "Erreur lors de l'enregistrement", "error")
      }
    } catch (error) {
      console.error("Erreur enregistrement:", error)
      addNotification("Erreur lors de l'enregistrement", "error")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Delete secretariat
  const deleteSecretariat = async () => {
    if (!selectedSecretariat) return

    try {
      const response = await fetch(`${API_BASE_URL}?action=delete&id=${selectedSecretariat.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      })

      const result = await response.json()

      if (result.success) {
        addNotification("Secrétariat supprimé avec succès", "success")
        setShowDeleteModal(false)
        setSelectedSecretariat(null)
        loadSecretariats()
      } else {
        addNotification(result.message || "Erreur lors de la suppression", "error")
      }
    } catch (error) {
      console.error("Erreur suppression:", error)
      addNotification("Erreur lors de la suppression", "error")
    }
  }

  // Modal handlers
  const openAddModal = () => {
    setCurrentStep(1)
    setMatriculeInput("")
    setVerificationError("")
    setFoundUser(null)
    setFormData({
      id: 0,
      nom_secretariat: "",
      secretaire_regional: "",
      contact_sr: "",
      region_secretariat: "",
      matricule_sr: "",
    })
    setShowAddModal(true)
  }

  const openEditModal = (secretariat: Secretariat) => {
    setFormData({
      id: secretariat.id,
      nom_secretariat: secretariat.nom_secretariat,
      secretaire_regional: secretariat.sr,
      contact_sr: secretariat.contact_sr,
      region_secretariat: secretariat.region_secretariat,
      matricule_sr: secretariat.matricule_sr || "",
    })
    setShowMenuModal(false)
    setShowEditModal(true)
  }

  const openDeleteModal = (secretariat: Secretariat) => {
    setSelectedSecretariat(secretariat)
    setShowMenuModal(false)
    setShowDeleteModal(true)
  }

  const closeModal = () => {
    setShowAddModal(false)
    setShowEditModal(false)
    setShowDeleteModal(false)
    setCurrentStep(1)
    setMatriculeInput("")
    setVerificationError("")
    setFoundUser(null)
    setFormData({
      id: 0,
      nom_secretariat: "",
      secretaire_regional: "",
      contact_sr: "",
      region_secretariat: "",
      matricule_sr: "",
    })
  }

  const backToVerification = () => {
    setCurrentStep(1)
    setFoundUser(null)
    setFormData({
      id: 0,
      nom_secretariat: "",
      secretaire_regional: "",
      contact_sr: "",
      region_secretariat: "",
      matricule_sr: "",
    })
  }

  // Format date
  const formatDate = (dateString: string) => {
    if (!dateString) return "Non défini"
    const date = new Date(dateString)
    const now = new Date()
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
    if (diffInSeconds < 60) return "À l'instant"
    if (diffInSeconds < 3600) return `Il y a ${Math.floor(diffInSeconds / 60)} min`
    return date.toLocaleDateString("fr-FR")
  }

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    loadSecretariats()
  }, [])

  // Render secretariat card - LIST VIEW
  const renderListItem = ({ item }: { item: Secretariat }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={() => {
        setSelectedSecretariat(item)
        setShowMenuModal(true)
      }}
      activeOpacity={0.7}
    >
      <View style={styles.listItemIcon}>
        <Ionicons name="briefcase" size={24} color="#059669" />
      </View>
      <View style={styles.listItemInfo}>
        <Text style={styles.listItemTitle} numberOfLines={1}>
          {item.nom_secretariat}
        </Text>
        <Text style={styles.listItemSubtitle} numberOfLines={1}>
          {item.sr}
        </Text>
        <View style={styles.listItemFooter}>
          <View style={styles.badge}>
            <Ionicons name="location" size={12} color="#059669" />
            <Text style={styles.badgeText}>{item.region_secretariat}</Text>
          </View>
          <View style={styles.badgeSecondary}>
            <Ionicons name="call" size={12} color="#6B7280" />
            <Text style={styles.badgeTextSecondary}>{item.contact_sr}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  )

  // Render secretariat card - GRID VIEW
  const renderGridItem = ({ item }: { item: Secretariat }) => (
    <TouchableOpacity
      style={styles.gridItem}
      onPress={() => {
        setSelectedSecretariat(item)
        setShowMenuModal(true)
      }}
      activeOpacity={0.7}
    >
      <View style={styles.gridItemHeader}>
        <View style={styles.gridItemIconContainer}>
          <Ionicons name="briefcase" size={24} color="#059669" />
        </View>
      </View>
      <Text style={styles.gridItemTitle} numberOfLines={2}>
        {item.nom_secretariat}
      </Text>
      <Text style={styles.gridItemSubtitle} numberOfLines={1}>
        {item.sr}
      </Text>
      <View style={styles.gridItemBadge}>
        <Ionicons name="location" size={12} color="#059669" />
        <Text style={styles.gridItemBadgeText} numberOfLines={1}>
          {item.region_secretariat}
        </Text>
      </View>
    </TouchableOpacity>
  )

  // Render Step 1: Verification
  const renderVerificationStep = () => (
    <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
      <Text style={styles.stepDescription}>
        Saisissez le matricule du secrétaire pour récupérer automatiquement ses informations.
      </Text>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Matricule du secrétaire *</Text>
        <TextInput
          style={styles.modalInput}
          value={matriculeInput}
          onChangeText={(text) => setMatriculeInput(formatMatricule(text))}
          placeholder="Ex: ABO-SOU-24-002"
          placeholderTextColor="#9ca3af"
          editable={!isVerifying}
          autoCapitalize="characters"
          maxLength={14}
        />
      </View>

      {verificationError ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={20} color="#EF4444" />
          <Text style={styles.errorText}>{verificationError}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.verifyBtn, (!matriculeInput.trim() || isVerifying) && styles.verifyBtnDisabled]}
        onPress={verifyMatricule}
        disabled={!matriculeInput.trim() || isVerifying}
      >
        {isVerifying ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
        )}
        <Text style={styles.verifyBtnText}>{isVerifying ? "Vérification..." : "Vérifier le matricule"}</Text>
      </TouchableOpacity>
    </ScrollView>
  )

  // Render Step 2: Form
  const renderFormStep = () => (
    <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
      {foundUser && !showEditModal && (
        <View style={styles.foundUserBox}>
          <Ionicons name="checkmark-circle" size={20} color="#059669" />
          <Text style={styles.foundUserText}>Informations récupérées avec succès</Text>
        </View>
      )}

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Nom du secrétariat *</Text>
        <TextInput
          style={styles.modalInput}
          value={formData.nom_secretariat}
          onChangeText={(text) => setFormData({ ...formData, nom_secretariat: text })}
          placeholder="Ex: SR ABIDJAN"
          placeholderTextColor="#9ca3af"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Secrétaire régional *</Text>
        <TextInput
          style={styles.modalInput}
          value={formData.secretaire_regional}
          onChangeText={(text) => setFormData({ ...formData, secretaire_regional: text })}
          placeholder="Ex: Mohamed Traoré"
          placeholderTextColor="#9ca3af"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Contact SR *</Text>
        <TextInput
          style={styles.modalInput}
          value={formData.contact_sr}
          onChangeText={(text) => setFormData({ ...formData, contact_sr: text })}
          placeholder="Ex: 0714157323"
          placeholderTextColor="#9ca3af"
          keyboardType="phone-pad"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Région secrétariat *</Text>
        <TextInput
          style={styles.modalInput}
          value={formData.region_secretariat}
          onChangeText={(text) => setFormData({ ...formData, region_secretariat: text })}
          placeholder="Ex: Abidjan"
          placeholderTextColor="#9ca3af"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Matricule SR *</Text>
        <TextInput
          style={styles.modalInput}
          value={formData.matricule_sr}
          onChangeText={(text) => setFormData({ ...formData, matricule_sr: formatMatricule(text) })}
          placeholder="Ex: ABO-SOU-24-002"
          placeholderTextColor="#9ca3af"
          autoCapitalize="characters"
          maxLength={14}
        />
      </View>
    </ScrollView>
  )

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Mes Secrétariats</Text>
            <View style={styles.headerActions}>
              <TouchableOpacity style={styles.headerIconBtn} onPress={openAddModal}>
                <Ionicons name="add" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Ionicons name="briefcase" size={20} color="#D1FAE5" />
              <Text style={styles.statValue}>{secretariats.length}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="eye" size={20} color="#D1FAE5" />
              <Text style={styles.statValue}>{filteredSecretariats.length}</Text>
              <Text style={styles.statLabel}>Affichés</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#6B7280" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Rechercher un secrétariat..."
            placeholderTextColor="#9CA3AF"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")} style={styles.clearSearchBtn}>
              <Ionicons name="close-circle" size={20} color="#6B7280" />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.viewModeContainer}>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === "list" && styles.viewModeActive]}
            onPress={() => setViewMode("list")}
          >
            <Ionicons name="list" size={18} color={viewMode === "list" ? "#fff" : "#6B7280"} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === "grid" && styles.viewModeActive]}
            onPress={() => setViewMode("grid")}
          >
            <Ionicons name="grid" size={18} color={viewMode === "grid" ? "#fff" : "#6B7280"} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#059669" />
          <Text style={styles.loadingText}>Chargement des secrétariats...</Text>
        </View>
      ) : filteredSecretariats.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="briefcase-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Aucun secrétariat trouvé</Text>
          <Text style={styles.emptyText}>Commencez par ajouter votre premier secrétariat</Text>
          <TouchableOpacity style={styles.emptyAddBtn} onPress={openAddModal}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.emptyAddBtnText}>Ajouter un secrétariat</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredSecretariats}
          renderItem={viewMode === "list" ? renderListItem : renderGridItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={viewMode === "list" ? styles.listContent : styles.gridContent}
          numColumns={viewMode === "grid" ? 2 : 1}
          key={viewMode}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Add/Edit Modal */}
      <Modal visible={showAddModal || showEditModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {showEditModal
                  ? "Modifier le secrétariat"
                  : currentStep === 1
                    ? "Vérification du secrétaire"
                    : "Ajouter un secrétariat"}
              </Text>
              <TouchableOpacity onPress={closeModal}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Step Indicator */}
            {!showEditModal && (
              <View style={styles.stepsIndicator}>
                <View style={[styles.stepDot, currentStep >= 1 && styles.stepDotActive]} />
                <View style={[styles.stepLine, currentStep > 1 && styles.stepLineActive]} />
                <View style={[styles.stepDot, currentStep >= 2 && styles.stepDotActive]} />
              </View>
            )}

            {showEditModal ? renderFormStep() : currentStep === 1 ? renderVerificationStep() : renderFormStep()}

            {/* Footer */}
            {(showEditModal || currentStep === 2) && (
              <View style={styles.modalFooter}>
                {!showEditModal && (
                  <TouchableOpacity style={styles.modalBackBtn} onPress={backToVerification}>
                    <Ionicons name="arrow-back" size={18} color="#374151" />
                    <Text style={styles.modalBackText}>Retour</Text>
                  </TouchableOpacity>
                )}
                {showEditModal && (
                  <TouchableOpacity style={styles.modalCancelBtn} onPress={closeModal}>
                    <Text style={styles.modalCancelText}>Annuler</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.modalSubmitBtn, isSubmitting && styles.modalSubmitBtnDisabled]}
                  onPress={submitForm}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={20} color="#fff" />
                      <Text style={styles.modalSubmitText}>{showEditModal ? "Modifier" : "Ajouter"}</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Menu Modal */}
      <Modal visible={showMenuModal} animationType="fade" transparent>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowMenuModal(false)}>
          <View style={styles.menuModalContent}>
            <Text style={styles.menuTitle}>{selectedSecretariat?.nom_secretariat}</Text>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => selectedSecretariat && openEditModal(selectedSecretariat)}
            >
              <Ionicons name="create-outline" size={20} color="#059669" />
              <Text style={styles.menuItemText}>Modifier</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => selectedSecretariat && openDeleteModal(selectedSecretariat)}
            >
              <Ionicons name="trash-outline" size={20} color="#ef4444" />
              <Text style={[styles.menuItemText, { color: "#ef4444" }]}>Supprimer</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuCancelButton} onPress={() => setShowMenuModal(false)}>
              <Text style={styles.menuCancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal visible={showDeleteModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModalContent}>
            <View style={styles.deleteIconContainer}>
              <Ionicons name="warning" size={48} color="#EF4444" />
            </View>
            <Text style={styles.deleteModalTitle}>Confirmer la suppression</Text>
            <Text style={styles.deleteModalText}>
              Êtes-vous sûr de vouloir supprimer le secrétariat "{selectedSecretariat?.nom_secretariat}" ?
            </Text>
            <Text style={styles.deleteModalWarning}>Cette action est irréversible !</Text>
            <View style={styles.deleteModalFooter}>
              <TouchableOpacity style={styles.deleteCancelBtn} onPress={() => setShowDeleteModal(false)}>
                <Text style={styles.deleteCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteConfirmBtn} onPress={deleteSecretariat}>
                <Ionicons name="trash" size={20} color="#fff" />
                <Text style={styles.deleteConfirmText}>Supprimer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Notifications */}
      {notifications.map((notification) => (
        <TouchableOpacity
          key={notification.id}
          style={[
            styles.notification,
            notification.type === "success" && styles.notificationSuccess,
            notification.type === "error" && styles.notificationError,
          ]}
          onPress={() => removeNotification(notification.id)}
        >
          <Ionicons
            name={notification.type === "success" ? "checkmark-circle" : "close-circle"}
            size={20}
            color="#fff"
          />
          <Text style={styles.notificationText}>{notification.message}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },

  // NOTIFICATIONS
  notification: {
    position: "absolute",
    top: 50,
    left: 20,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    zIndex: 1000,
    elevation: 10,
  },
  notificationSuccess: { backgroundColor: "#059669" },
  notificationError: { backgroundColor: "#EF4444" },
  notificationText: { color: "#fff", fontSize: 14, fontWeight: "600", flex: 1 },

  // HEADER
  headerContainer: {
    backgroundColor: "#059669",
    paddingBottom: 20,
  },
  header: {
    paddingTop: 48,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  headerIconBtn: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 8,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingVertical: 16,
    borderRadius: 16,
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statValue: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 4,
  },
  statLabel: {
    color: "#D1FAE5",
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
  },

  // RECHERCHE
  searchSection: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: "#F9FAFB",
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
  },
  clearSearchBtn: {
    padding: 4,
  },
  viewModeContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  viewModeButton: {
    padding: 10,
    borderRadius: 8,
  },
  viewModeActive: {
    backgroundColor: "#059669",
  },

  // LOADING & EMPTY
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 15,
    color: "#6B7280",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 20,
  },
  emptyAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyAddBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },

  // LISTE
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginBottom: 12,
    borderRadius: 16,
    padding: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  listItemIcon: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  listItemInfo: {
    flex: 1,
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
  },
  listItemSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 8,
  },
  listItemFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#ECFDF5",
    gap: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#059669",
  },
  badgeSecondary: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    gap: 4,
  },
  badgeTextSecondary: {
    fontSize: 12,
    fontWeight: "500",
    color: "#6B7280",
  },

  // GRILLE
  gridContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  gridItem: {
    flex: 1,
    margin: 6,
    maxWidth: "48%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  gridItemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  gridItemIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center",
  },
  gridItemTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
    lineHeight: 18,
  },
  gridItemSubtitle: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 8,
  },
  gridItemBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  gridItemBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#059669",
  },

  // MODALS
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  // Modal Ajout/Edit
  modalContent: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "#fff",
    borderRadius: 20,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },
  stepsIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 0,
  },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#E5E7EB",
  },
  stepDotActive: {
    backgroundColor: "#059669",
  },
  stepLine: {
    width: 60,
    height: 3,
    backgroundColor: "#E5E7EB",
  },
  stepLineActive: {
    backgroundColor: "#059669",
  },
  stepDescription: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20,
  },
  modalBody: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#F9FAFB",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEE2E2",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  errorText: {
    color: "#EF4444",
    fontSize: 14,
    flex: 1,
  },
  foundUserBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ECFDF5",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  foundUserText: {
    color: "#059669",
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  verifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  verifyBtnDisabled: {
    backgroundColor: "#9CA3AF",
  },
  verifyBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalFooter: {
    flexDirection: "row",
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  modalBackBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
  },
  modalBackText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },
  modalSubmitBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#059669",
    elevation: 3,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  modalSubmitBtnDisabled: {
    backgroundColor: "#9CA3AF",
    elevation: 0,
    shadowOpacity: 0,
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
  },

  // Menu Modal
  menuModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 20,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  menuItemText: {
    fontSize: 16,
    color: "#374151",
  },
  menuCancelButton: {
    alignItems: "center",
    paddingVertical: 16,
    marginTop: 8,
  },
  menuCancelText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#6b7280",
  },

  // Modal Suppression
  deleteModalContent: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
  },
  deleteIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 8,
  },
  deleteModalText: {
    fontSize: 15,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 8,
  },
  deleteModalWarning: {
    fontSize: 13,
    color: "#EF4444",
    fontWeight: "500",
    marginBottom: 20,
  },
  deleteModalFooter: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  deleteCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  deleteCancelText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },
  deleteConfirmBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#EF4444",
  },
  deleteConfirmText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
  },
})
