"use client"

import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import { useEffect, useMemo, useRef, useState } from "react"
import {
    ActivityIndicator,
    FlatList,
    Keyboard,
    Modal,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from "react-native"

const API_BASE_URL = "https://sogetrag.com/apistage/sous-comites-api.php"
const ORGANES_API_URL = "https://sogetrag.com/api/organes-api.php"

// Simule le userStore - à remplacer par votre vrai store
const userStore = {
  user: {
    je_suis: "CE_CE", // ou autre valeur
    region: "ABIDJAN",
  },
}

interface SousComite {
  id: string
  nom_sous_comite: string
  nom_president_sc: string
  contact_president_sc: string
  email_president_sc: string
  matricul_sc: string
  secretariat: string
}

interface Notification {
  id: string
  message: string
  type: "success" | "error" | "info"
}

export default function SousComitesListScreen() {
  const router = useRouter()
  const [sousComites, setSousComites] = useState<SousComite[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchText, setSearchText] = useState("")
  const [menuVisible, setMenuVisible] = useState(false)
  const [viewMode, setViewMode] = useState<"grid" | "list">("list")

  // Modals
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [filterModalVisible, setFilterModalVisible] = useState(false)

  // Formulaire en 2 étapes
  const [currentStep, setCurrentStep] = useState(1)
  const [matriculeInput, setMatriculeInput] = useState("")
  const [isVerifying, setIsVerifying] = useState(false)
  const [verificationError, setVerificationError] = useState("")
  const [foundUser, setFoundUser] = useState<any>(null)

  // Formulaire
  const [form, setForm] = useState({
    nom_sous_comite: "",
    nom_president_sc: "",
    contact_president_sc: "",
    email_president_sc: "",
    matricul_sc: "",
    secretariat: "",
  })

  // Edition/Suppression
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteName, setDeleteName] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Filtres
  const [selectedFilter, setSelectedFilter] = useState("Tous")
  const secretariats = useMemo(() => {
    const unique = [...new Set(sousComites.map((sc) => sc.secretariat).filter(Boolean))]
    return ["Tous", ...unique]
  }, [sousComites])

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([])

  const searchInputRef = useRef(null)

  useEffect(() => {
    loadSousComites()
  }, [])

  const addNotification = (message: string, type: "success" | "error" | "info") => {
    const id = Math.random().toString()
    setNotifications((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    }, 3000)
  }

  const loadSousComites = async () => {
    try {
      setLoading(true)
      const action = userStore.user.je_suis === "CE_CE" ? "listall" : "list"
      const url = `${API_BASE_URL}?action=${action}&zone=${userStore.user.region}&r=${Math.random()}`

      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
      })

      if (!response.ok) {
        addNotification("Erreur lors du chargement des données", "error")
        return
      }

      const data = await response.json()

      if (Array.isArray(data)) {
        setSousComites(data)
        addNotification(`${data.length} sous comité(s) chargé(s)`, "success")
      } else {
        addNotification(data?.error || "Format de données invalide", "error")
      }
    } catch (error: any) {
      addNotification("Erreur de connexion: " + error.message, "error")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const onRefresh = () => {
    setRefreshing(true)
    loadSousComites()
  }

  const formatMatricule = (text: string) => {
    // Retirer tous les caractères non alphanumériques et convertir en majuscules
    const cleaned = text.toUpperCase().replace(/[^A-Z0-9]/g, "")

    // Appliquer le format XXX-XXX-XX-XXX
    let formatted = ""
    for (let i = 0; i < cleaned.length && i < 11; i++) {
      if (i === 3 || i === 6) {
        formatted += "-"
      } else if (i === 8) {
        formatted += "-"
      }
      formatted += cleaned[i]
    }

    return formatted
  }

  // Vérification du matricule (étape 1)
  const verifyMatricule = async () => {
    if (!matriculeInput.trim()) {
      setVerificationError("Veuillez saisir un matricule")
      return
    }

    setIsVerifying(true)
    setVerificationError("")
    setFoundUser(null)

    try {
      const matriculeCleaned = matriculeInput.replace(/[^A-Z0-9]/g, "")

      const response = await fetch(`${ORGANES_API_URL}?action=get_user_by_matricule2`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricule: matriculeCleaned }),
      })

      const data = await response.json()

      if (data.success && data.user) {
        setFoundUser(data.user)
        const nomComplet = data.user.nom + (data.user.prenom ? " " + data.user.prenom : "")

        setForm({
          nom_sous_comite: data.user.ville_commune || "",
          nom_president_sc: nomComplet,
          contact_president_sc: data.user.telephone || data.user.contact || data.user.phone || "",
          email_president_sc: "sc_" + (data.user.ville_commune || "").toLowerCase() + "@aeemci-ce.ci",
          matricul_sc: data.user.matricule || matriculeCleaned,
          secretariat: data.user.region || "",
        })

        setCurrentStep(2)
        addNotification("Informations du président récupérées!", "success")
      } else {
        setVerificationError(data.error || "Aucun utilisateur trouvé avec ce matricule")
      }
    } catch (err: any) {
      setVerificationError("Erreur lors de la vérification du matricule")
    } finally {
      setIsVerifying(false)
    }
  }

  // Soumission du formulaire (création ou modification)
  const submitForm = async () => {
    if (
      !form.nom_sous_comite ||
      !form.nom_president_sc ||
      !form.contact_president_sc ||
      !form.email_president_sc ||
      !form.matricul_sc
    ) {
      addNotification("Veuillez remplir tous les champs obligatoires", "error")
      return
    }

    setIsSubmitting(true)

    try {
      const isEdit = editModalVisible
      const action = isEdit ? "update" : "create"
      const url = isEdit ? `${API_BASE_URL}?action=${action}&id=${editingId}` : `${API_BASE_URL}?action=${action}`

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })

      const data = await response.json()

      if (response.ok) {
        addNotification(isEdit ? "Sous comité modifié avec succès!" : "Sous comité ajouté avec succès!", "success")
        closeAllModals()
        await loadSousComites()
      } else {
        addNotification("Erreur: " + (data.error || "Une erreur est survenue"), "error")
      }
    } catch (error: any) {
      addNotification("Erreur lors de l'enregistrement: " + error.message, "error")
    } finally {
      setIsSubmitting(false)
    }
  }

  // Suppression
  const deleteSousComite = async () => {
    if (!deleteId) return

    try {
      const response = await fetch(`${API_BASE_URL}?action=delete&id=${deleteId}`, {
        method: "POST",
      })

      const data = await response.json()

      if (response.ok) {
        addNotification("Sous comité supprimé avec succès!", "success")
        closeAllModals()
        await loadSousComites()
      } else {
        addNotification("Erreur lors de la suppression: " + (data.error || "Une erreur est survenue"), "error")
      }
    } catch (error: any) {
      addNotification("Erreur lors de la suppression: " + error.message, "error")
    }
  }

  // Ouvrir le modal d'édition
  const openEditModal = (item: SousComite) => {
    setEditingId(item.id)
    setForm({
      nom_sous_comite: item.nom_sous_comite,
      nom_president_sc: item.nom_president_sc,
      contact_president_sc: item.contact_president_sc,
      email_president_sc: item.email_president_sc,
      matricul_sc: item.matricul_sc,
      secretariat: item.secretariat,
    })
    setEditModalVisible(true)
  }

  // Ouvrir le modal de suppression
  const openDeleteModal = (item: SousComite) => {
    setDeleteId(item.id)
    setDeleteName(item.nom_sous_comite)
    setDeleteModalVisible(true)
  }

  // Fermer tous les modals
  const closeAllModals = () => {
    setAddModalVisible(false)
    setEditModalVisible(false)
    setDeleteModalVisible(false)
    setFilterModalVisible(false)
    setCurrentStep(1)
    setMatriculeInput("")
    setVerificationError("")
    setFoundUser(null)
    setEditingId(null)
    setDeleteId(null)
    setDeleteName("")
    setForm({
      nom_sous_comite: "",
      nom_president_sc: "",
      contact_president_sc: "",
      email_president_sc: "",
      matricul_sc: "",
      secretariat: "",
    })
  }

  // Filtrage
  const filteredSousComites = useMemo(() => {
    let result = sousComites

    if (searchText) {
      result = result.filter(
        (sc) =>
          sc.nom_sous_comite?.toLowerCase().includes(searchText.toLowerCase()) ||
          sc.nom_president_sc?.toLowerCase().includes(searchText.toLowerCase()) ||
          sc.matricul_sc?.toLowerCase().includes(searchText.toLowerCase()),
      )
    }

    if (selectedFilter !== "Tous") {
      result = result.filter((sc) => sc.secretariat === selectedFilter)
    }

    return result
  }, [sousComites, searchText, selectedFilter])

  const handleOutsidePress = () => {
    if (menuVisible) setMenuVisible(false)
    Keyboard.dismiss()
  }

  // Stats
  const stats = useMemo(() => {
    const total = sousComites.length
    const secretariatsCount = new Set(sousComites.map((sc) => sc.secretariat).filter(Boolean)).size
    return { total, secretariatsCount }
  }, [sousComites])

  const renderListItem = ({ item }: { item: SousComite }) => (
    <TouchableOpacity style={styles.listItem} activeOpacity={0.7} onPress={() => openEditModal(item)}>
      <View style={styles.listItemIcon}>
        <Ionicons name="people" size={24} color="#059669" />
      </View>
      <View style={styles.listItemInfo}>
        <Text style={styles.listItemTitle} numberOfLines={1}>
          {item.nom_sous_comite}
        </Text>
        <Text style={styles.listItemSubtitle} numberOfLines={1}>
          <Ionicons name="person" size={12} color="#6B7280" /> {item.nom_president_sc}
        </Text>
        <View style={styles.listItemFooter}>
          <View style={styles.badge}>
            <Ionicons name="location" size={12} color="#059669" />
            <Text style={styles.badgeText}>{item.secretariat || "N/A"}</Text>
          </View>
          <View style={styles.badgeSecondary}>
            <Ionicons name="card" size={12} color="#6B7280" />
            <Text style={styles.badgeTextSecondary}>{item.matricul_sc}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  )

  const renderGridItem = ({ item }: { item: SousComite }) => (
    <TouchableOpacity style={styles.gridItem} activeOpacity={0.7} onPress={() => openEditModal(item)}>
      <View style={styles.gridItemHeader}>
        <View style={styles.gridItemIconContainer}>
          <Ionicons name="people" size={28} color="#059669" />
        </View>
      </View>
      <Text style={styles.gridItemTitle} numberOfLines={2}>
        {item.nom_sous_comite}
      </Text>
      <Text style={styles.gridItemSubtitle} numberOfLines={1}>
        {item.nom_president_sc}
      </Text>
      <View style={styles.gridItemBadge}>
        <Ionicons name="location" size={12} color="#059669" />
        <Text style={styles.gridItemBadgeText}>{item.secretariat || "N/A"}</Text>
      </View>
    </TouchableOpacity>
  )

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />
      <TouchableWithoutFeedback onPress={handleOutsidePress}>
        <View style={styles.container}>
          {/* NOTIFICATIONS */}
          {notifications.map((notif) => (
            <View
              key={notif.id}
              style={[
                styles.notification,
                notif.type === "success" && styles.notificationSuccess,
                notif.type === "error" && styles.notificationError,
              ]}
            >
              <Ionicons name={notif.type === "success" ? "checkmark-circle" : "alert-circle"} size={20} color="#fff" />
              <Text style={styles.notificationText}>{notif.message}</Text>
            </View>
          ))}

          {/* HEADER */}
          <View style={styles.headerContainer}>
            <View style={styles.header}>
              <View style={styles.headerTop}>
                <Text style={styles.headerTitle}>Sous Comités</Text>
                <View style={styles.headerActions}>
                  <TouchableOpacity
                    style={styles.headerIconBtn}
                    onPress={() => setViewMode(viewMode === "list" ? "grid" : "list")}
                  >
                    <Ionicons name={viewMode === "list" ? "grid" : "list"} size={22} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.headerIconBtn} onPress={() => setMenuVisible(!menuVisible)}>
                    <Ionicons name="ellipsis-vertical" size={24} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Stats */}
              <View style={styles.statsContainer}>
                <View style={styles.statItem}>
                  <Ionicons name="people" size={20} color="#fff" />
                  <Text style={styles.statValue}>{stats.total}</Text>
                  <Text style={styles.statLabel}>Sous Comités</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Ionicons name="location" size={20} color="#10B981" />
                  <Text style={styles.statValue}>{stats.secretariatsCount}</Text>
                  <Text style={styles.statLabel}>Secrétariats</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Ionicons name="eye" size={20} color="#F59E0B" />
                  <Text style={styles.statValue}>{filteredSousComites.length}</Text>
                  <Text style={styles.statLabel}>Affichés</Text>
                </View>
              </View>
            </View>
          </View>

          {/* DROPDOWN MENU */}
          {menuVisible && (
            <>
              <TouchableOpacity
                style={styles.dropdownOverlay}
                activeOpacity={1}
                onPress={() => setMenuVisible(false)}
              />
              <View style={styles.dropdown}>
                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false)
                    setAddModalVisible(true)
                  }}
                >
                  <Ionicons name="add-circle-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Ajouter un sous comité</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false)
                    loadSousComites()
                  }}
                >
                  <Ionicons name="refresh-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Actualiser</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* RECHERCHE ET FILTRES */}
          <View style={styles.searchSection}>
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
              <TextInput
                ref={searchInputRef}
                placeholder="Rechercher un sous comité..."
                placeholderTextColor="#9CA3AF"
                style={styles.searchInput}
                value={searchText}
                onChangeText={setSearchText}
                onFocus={() => setMenuVisible(false)}
              />
              {searchText.length > 0 && (
                <TouchableOpacity onPress={() => setSearchText("")} style={styles.clearSearchBtn}>
                  <Ionicons name="close-circle" size={20} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity style={styles.filterBtn} onPress={() => setFilterModalVisible(true)}>
              <Ionicons name="filter" size={20} color="#059669" />
              {selectedFilter !== "Tous" && <View style={styles.filterDot} />}
            </TouchableOpacity>
          </View>

          {/* Filtre actif */}
          {selectedFilter !== "Tous" && (
            <View style={styles.activeFilterBanner}>
              <View style={styles.activeFilterContent}>
                <Ionicons name="funnel" size={16} color="#059669" />
                <Text style={styles.activeFilterText}>Secrétariat: {selectedFilter}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedFilter("Tous")}>
                <Ionicons name="close-circle" size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>
          )}

          {/* LISTE DES SOUS COMITÉS */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>Chargement des sous comités...</Text>
            </View>
          ) : filteredSousComites.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={80} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>Aucun sous comité trouvé</Text>
              <Text style={styles.emptyText}>
                {searchText ? "Aucun résultat pour votre recherche" : "Commencez par ajouter un sous comité"}
              </Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={() => setAddModalVisible(true)}>
                <Ionicons name="add-circle" size={20} color="#fff" />
                <Text style={styles.emptyAddBtnText}>Ajouter un sous comité</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={filteredSousComites}
              keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
              renderItem={viewMode === "list" ? renderListItem : renderGridItem}
              numColumns={viewMode === "grid" ? 2 : 1}
              key={viewMode}
              contentContainerStyle={[styles.listContent, viewMode === "grid" && styles.gridContent]}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} />}
              showsVerticalScrollIndicator={false}
            />
          )}

          <Modal
            visible={filterModalVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setFilterModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.filterModalContent}>
                <View style={styles.filterModalHeader}>
                  <Text style={styles.filterModalTitle}>Filtrer par secrétariat</Text>
                  <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={true}>
                  {secretariats.map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[styles.filterOption, selectedFilter === option && styles.filterOptionSelected]}
                      onPress={() => {
                        setSelectedFilter(option)
                        setFilterModalVisible(false)
                      }}
                    >
                      <Text
                        style={[styles.filterOptionText, selectedFilter === option && styles.filterOptionTextSelected]}
                      >
                        {option}
                      </Text>
                      {selectedFilter === option && <Ionicons name="checkmark-circle" size={20} color="#059669" />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* MODAL AJOUT - ÉTAPE 1 & 2 */}
          <Modal animationType="slide" transparent={true} visible={addModalVisible} onRequestClose={closeAllModals}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {currentStep === 1 ? "Vérifier le matricule" : "Ajouter un sous comité"}
                  </Text>
                  <TouchableOpacity onPress={closeAllModals}>
                    <Ionicons name="close" size={28} color="#333" />
                  </TouchableOpacity>
                </View>

                {/* Indicateur d'étapes */}
                <View style={styles.stepsIndicator}>
                  <View style={[styles.stepDot, currentStep >= 1 && styles.stepDotActive]} />
                  <View style={[styles.stepLine, currentStep >= 2 && styles.stepLineActive]} />
                  <View style={[styles.stepDot, currentStep >= 2 && styles.stepDotActive]} />
                </View>

                {currentStep === 1 ? (
                  // ÉTAPE 1: Vérification matricule
                  <View style={styles.modalBody}>
                    <Text style={styles.stepDescription}>
                      Entrez le matricule du président pour vérifier son identité
                    </Text>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        <Ionicons name="card" size={14} color="#374151" /> Matricule *
                      </Text>
                      <TextInput
                        placeholder="Ex: XXX-XXX-XX-XXX"
                        placeholderTextColor="#9CA3AF"
                        style={styles.modalInput}
                        value={matriculeInput}
                        onChangeText={(text) => setMatriculeInput(formatMatricule(text))}
                        autoCapitalize="characters"
                        maxLength={14}
                      />
                    </View>

                    {verificationError ? (
                      <View style={styles.errorBox}>
                        <Ionicons name="alert-circle" size={16} color="#EF4444" />
                        <Text style={styles.errorText}>{verificationError}</Text>
                      </View>
                    ) : null}

                    <TouchableOpacity
                      style={[styles.verifyBtn, isVerifying && styles.verifyBtnDisabled]}
                      onPress={verifyMatricule}
                      disabled={isVerifying}
                    >
                      {isVerifying ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Ionicons name="search" size={20} color="#fff" />
                          <Text style={styles.verifyBtnText}>Vérifier</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : (
                  // ÉTAPE 2: Formulaire complet
                  <View style={styles.modalBody}>
                    {foundUser && (
                      <View style={styles.foundUserBox}>
                        <Ionicons name="checkmark-circle" size={20} color="#059669" />
                        <Text style={styles.foundUserText}>Président identifié: {form.nom_president_sc}</Text>
                      </View>
                    )}

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        <Ionicons name="business" size={14} color="#374151" /> Nom du sous comité *
                      </Text>
                      <TextInput
                        placeholder="Ex: Cocody"
                        placeholderTextColor="#9CA3AF"
                        style={styles.modalInput}
                        value={form.nom_sous_comite}
                        onChangeText={(text) => setForm({ ...form, nom_sous_comite: text })}
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        <Ionicons name="person" size={14} color="#374151" /> Nom du président *
                      </Text>
                      <TextInput
                        placeholder="Ex: Koné Ibrahim"
                        placeholderTextColor="#9CA3AF"
                        style={styles.modalInput}
                        value={form.nom_president_sc}
                        onChangeText={(text) => setForm({ ...form, nom_president_sc: text })}
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        <Ionicons name="call" size={14} color="#374151" /> Contact *
                      </Text>
                      <TextInput
                        placeholder="Ex: 0700000000"
                        placeholderTextColor="#9CA3AF"
                        style={styles.modalInput}
                        value={form.contact_president_sc}
                        onChangeText={(text) => setForm({ ...form, contact_president_sc: text })}
                        keyboardType="phone-pad"
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        <Ionicons name="mail" size={14} color="#374151" /> Email *
                      </Text>
                      <TextInput
                        placeholder="Ex: sc_cocody@aeemci-ce.ci"
                        placeholderTextColor="#9CA3AF"
                        style={styles.modalInput}
                        value={form.email_president_sc}
                        onChangeText={(text) => setForm({ ...form, email_president_sc: text })}
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        <Ionicons name="location" size={14} color="#374151" /> Secrétariat
                      </Text>
                      <TextInput
                        placeholder="Ex: ABIDJAN"
                        placeholderTextColor="#9CA3AF"
                        style={styles.modalInput}
                        value={form.secretariat}
                        onChangeText={(text) => setForm({ ...form, secretariat: text })}
                      />
                    </View>
                  </View>
                )}

                <View style={styles.modalFooter}>
                  {currentStep === 2 && (
                    <TouchableOpacity style={styles.modalBackBtn} onPress={() => setCurrentStep(1)}>
                      <Ionicons name="arrow-back" size={20} color="#374151" />
                      <Text style={styles.modalBackText}>Retour</Text>
                    </TouchableOpacity>
                  )}

                  {currentStep === 2 && (
                    <TouchableOpacity
                      style={[styles.modalSubmitBtn, isSubmitting && styles.modalSubmitBtnDisabled]}
                      onPress={submitForm}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Ionicons name="add-circle" size={20} color="#fff" />
                          <Text style={styles.modalSubmitText}>Ajouter</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          </Modal>

          {/* MODAL ÉDITION */}
          <Modal animationType="slide" transparent={true} visible={editModalVisible} onRequestClose={closeAllModals}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Modifier le sous comité</Text>
                  <TouchableOpacity onPress={closeAllModals}>
                    <Ionicons name="close" size={28} color="#333" />
                  </TouchableOpacity>
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="business" size={14} color="#374151" /> Nom du sous comité *
                    </Text>
                    <TextInput
                      style={styles.modalInput}
                      value={form.nom_sous_comite}
                      onChangeText={(text) => setForm({ ...form, nom_sous_comite: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="person" size={14} color="#374151" /> Nom du président *
                    </Text>
                    <TextInput
                      style={styles.modalInput}
                      value={form.nom_president_sc}
                      onChangeText={(text) => setForm({ ...form, nom_president_sc: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="call" size={14} color="#374151" /> Contact *
                    </Text>
                    <TextInput
                      style={styles.modalInput}
                      value={form.contact_president_sc}
                      onChangeText={(text) => setForm({ ...form, contact_president_sc: text })}
                      keyboardType="phone-pad"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="mail" size={14} color="#374151" /> Email *
                    </Text>
                    <TextInput
                      style={styles.modalInput}
                      value={form.email_president_sc}
                      onChangeText={(text) => setForm({ ...form, email_president_sc: text })}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="location" size={14} color="#374151" /> Secrétariat
                    </Text>
                    <TextInput
                      style={styles.modalInput}
                      value={form.secretariat}
                      onChangeText={(text) => setForm({ ...form, secretariat: text })}
                    />
                  </View>
                </View>

                <View style={styles.modalFooter}>
                  <TouchableOpacity style={styles.modalCancelBtn} onPress={closeAllModals}>
                    <Text style={styles.modalCancelText}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalSubmitBtn, isSubmitting && styles.modalSubmitBtnDisabled]}
                    onPress={submitForm}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle" size={20} color="#fff" />
                        <Text style={styles.modalSubmitText}>Enregistrer</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {/* MODAL SUPPRESSION */}
          <Modal animationType="fade" transparent={true} visible={deleteModalVisible} onRequestClose={closeAllModals}>
            <View style={styles.modalOverlay}>
              <View style={styles.deleteModalContent}>
                <View style={styles.deleteIconContainer}>
                  <Ionicons name="warning" size={48} color="#EF4444" />
                </View>
                <Text style={styles.deleteModalTitle}>Confirmer la suppression</Text>
                <Text style={styles.deleteModalText}>
                  Voulez-vous vraiment supprimer le sous comité "{deleteName}" ?
                </Text>
                <Text style={styles.deleteModalWarning}>Cette action est irréversible.</Text>

                <View style={styles.deleteModalFooter}>
                  <TouchableOpacity style={styles.deleteCancelBtn} onPress={closeAllModals}>
                    <Text style={styles.deleteCancelText}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteConfirmBtn} onPress={deleteSousComite}>
                    <Ionicons name="trash" size={18} color="#fff" />
                    <Text style={styles.deleteConfirmText}>Supprimer</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </View>
      </TouchableWithoutFeedback>
    </>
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

  // DROPDOWN
  dropdownOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998,
  },
  dropdown: {
    position: "absolute",
    top: 120,
    right: 20,
    backgroundColor: "#fff",
    minWidth: 220,
    borderRadius: 16,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    zIndex: 999,
    paddingVertical: 8,
  },
  dropdownItem: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dropdownText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#374151",
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginHorizontal: 12,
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
  filterBtn: {
    width: 48,
    height: 48,
    backgroundColor: "#fff",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    position: "relative",
  },
  filterDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },

  // FILTRE ACTIF
  activeFilterBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#D1FAE5",
  },
  activeFilterContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  activeFilterText: {
    color: "#059669",
    fontSize: 14,
    fontWeight: "600",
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
  deleteBtn: {
    padding: 8,
  },

  // GRILLE
  gridContent: {
    paddingHorizontal: 16,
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

  // Modal Filtre
  filterModalContent: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    maxHeight: "70%", // ajusté la hauteur max pour permettre le scroll
  },
  filterModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  filterModalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },
  filterOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: "#F9FAFB",
  },
  filterOptionSelected: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#D1FAE5",
  },
  filterOptionText: {
    fontSize: 16,
    color: "#374151",
    fontWeight: "500",
  },
  filterOptionTextSelected: {
    color: "#059669",
    fontWeight: "600",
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
