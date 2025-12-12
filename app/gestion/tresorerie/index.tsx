"use client"

import type React from "react"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useRouter } from "expo-router"
import { useEffect, useState } from "react"
import {
    ActivityIndicator,
    Dimensions,
    FlatList,
    Image,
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
const API_VERIFY_URL = "https://sogetrag.com/api/update_payment_status.php"
const SECRETARIATS_API_URL = "https://sogetrag.com/apistage/mes_secretariats_api.php"
const SOUS_COMITES_API_URL = "https://sogetrag.com/apistage/sous-comites-api.php"

interface Tresorerie {
  id: number
  libelle_organe: string
  organe: string
  mandat_debut: string
  mandat_fin: string
  droit: "lecture" | "ecriture"
  statut: string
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

type StepType = "president" | "choice" | "create" | "access" | "list"
type OrganeType = "secretariat" | "sous_comite" | "section" | ""

const currentYear = new Date().getFullYear()
const ANNEES = Array.from({ length: currentYear - 2015 + 6 }, (_, i) => (2015 + i).toString())

export default function TresoreriePage() {
  const router = useRouter()
  const [step, setStep] = useState<StepType>("list")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // Données du président
  const [matriculePresident, setMatriculePresident] = useState("")
  const [presidentInfo, setPresidentInfo] = useState<any>(null)
  const [verifying, setVerifying] = useState(false)

  // Trésoreries existantes du président
  const [existingTresoreries, setExistingTresoreries] = useState<Tresorerie[]>([])
  const [selectedTresorerie, setSelectedTresorerie] = useState<number | null>(null)
  const [choiceAction, setChoiceAction] = useState<"integrate" | "create" | null>(null)

  // Trésoreries accessibles par l'utilisateur connecté
  const [myTresoreries, setMyTresoreries] = useState<Tresorerie[]>([])
  const [loadingList, setLoadingList] = useState(true)

  const [secretariats, setSecretariats] = useState<Secretariat[]>([])
  const [sousComites, setSousComites] = useState<SousComite[]>([])
  const [filteredSousComites, setFilteredSousComites] = useState<SousComite[]>([])
  const [loadingSecretariats, setLoadingSecretariats] = useState(false)
  const [loadingSousComites, setLoadingSousComites] = useState(false)

  const [secretariatPickerVisible, setSecretariatPickerVisible] = useState(false)
  const [sousComitePickerVisible, setSousComitePickerVisible] = useState(false)
  const [anneeDebutPickerVisible, setAnneeDebutPickerVisible] = useState(false)
  const [anneeFinPickerVisible, setAnneeFinPickerVisible] = useState(false)

  // Données de création
  const [organe, setOrgane] = useState<OrganeType>("")
  const [selectedSecretariat, setSelectedSecretariat] = useState<Secretariat | null>(null)
  const [selectedSousComite, setSelectedSousComite] = useState<SousComite | null>(null)
  const [nomSection, setNomSection] = useState("")
  const [mandatDebut, setMandatDebut] = useState("")
  const [mandatFin, setMandatFin] = useState("")

  // User matricule
  const [userMatricule, setUserMatricule] = useState("")

  useEffect(() => {
    loadUserData()
    fetchSecretariats()
    fetchSousComites()
  }, [])

  useEffect(() => {
    if ((organe === "sous_comite" || organe === "section") && selectedSecretariat) {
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
  }, [selectedSecretariat, organe, sousComites])

  const loadUserData = async () => {
    try {
      const json = await AsyncStorage.getItem("USER_LOGGED")
      if (json) {
        const data = JSON.parse(json)
        const matricule = data.infos.matricule_gen || data.infos.matricule
        setUserMatricule(matricule)
        loadMyTresoreries(matricule)
      } else {
        setLoadingList(false)
      }
    } catch (error) {
      console.error("Erreur chargement user:", error)
      setLoadingList(false)
    }
  }

  const fetchSecretariats = async () => {
    setLoadingSecretariats(true)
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
    } finally {
      setLoadingSecretariats(false)
    }
  }

  const fetchSousComites = async () => {
    setLoadingSousComites(true)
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
    } finally {
      setLoadingSousComites(false)
    }
  }

  const loadMyTresoreries = async (matricule?: string) => {
    const mat = matricule || userMatricule
    if (!mat) return

    setLoadingList(true)
    try {
      const response = await fetch(
        `${API_BASE_URL}?action=list_tresoreries&matricule=${mat}&t=${Date.now()}&r=${Math.random()}`,
      )
      const data = await response.json()
      if (data.success) {
        setMyTresoreries(data.tresoreries || [])
      }
    } catch (err) {
      console.error("Erreur chargement trésoreries:", err)
    } finally {
      setLoadingList(false)
      setRefreshing(false)
    }
  }

  const onRefresh = () => {
    setRefreshing(true)
    loadMyTresoreries()
  }

  // Formater le matricule
  const handleMatriculeChange = (text: string) => {
    let raw = text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (raw.length > 3) raw = raw.slice(0, 3) + "-" + raw.slice(3)
    if (raw.length > 7) raw = raw.slice(0, 7) + "-" + raw.slice(7)
    if (raw.length > 10) raw = raw.slice(0, 10) + "-" + raw.slice(10, 13)
    setMatriculePresident(raw.slice(0, 14))
  }

  // Vérifier le matricule du président
  const verifyPresident = async () => {
    if (matriculePresident.length < 14) {
      setError("Matricule invalide")
      return
    }

    setVerifying(true)
    setError(null)

    try {
      const response = await fetch(API_VERIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricule: matriculePresident }),
      })
      const data = await response.json()

      if (!data.success || data.membre?.statut_paiement !== "PAYE") {
        setError("Ce matricule n'est pas valide ou le paiement n'a pas été effectué")
        setVerifying(false)
        return
      }

      setPresidentInfo(data.membre)

      const checkResponse = await fetch(
        `${API_BASE_URL}?action=check_tresorerie&matricule_president=${matriculePresident}&t=${Date.now()}`,
      )
      const checkData = await checkResponse.json()

      if (checkData.success && checkData.exists) {
        setExistingTresoreries(checkData.tresoreries)
        setStep("choice")
      } else {
        setStep("create")
      }
    } catch (err) {
      setError("Erreur lors de la vérification")
    } finally {
      setVerifying(false)
    }
  }

  const handleChoice = () => {
    if (choiceAction === "integrate" && selectedTresorerie) {
      requestAccess()
    } else if (choiceAction === "create") {
      setStep("create")
    }
  }

  const requestAccess = async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`${API_BASE_URL}?action=request_access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tresorerie_id: selectedTresorerie,
          matricule_membre: userMatricule,
          created_by: userMatricule,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setSuccess(data.message)
        setStep("access")
      } else {
        setError(data.error)
      }
    } catch (err) {
      setError("Erreur lors de la demande d'accès")
    } finally {
      setLoading(false)
    }
  }

  const createTresorerie = async () => {
    if (!organe) {
      setError("Veuillez sélectionner un type d'organe")
      return
    }

    if (organe === "secretariat" && !selectedSecretariat) {
      setError("Veuillez sélectionner un secrétariat")
      return
    }

    if (organe === "sous_comite" && (!selectedSecretariat || !selectedSousComite)) {
      setError("Veuillez sélectionner un secrétariat et un sous-comité")
      return
    }

    if (organe === "section" && (!selectedSecretariat || !selectedSousComite || !nomSection)) {
      setError("Veuillez sélectionner un secrétariat, un sous-comité et entrer le nom de la section")
      return
    }

    if (!mandatDebut || !mandatFin) {
      setError("Veuillez sélectionner les années de mandat")
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Déterminer le libellé de l'organe
      let libelleOrgane = ""
      if (organe === "secretariat") {
        libelleOrgane = selectedSecretariat?.nom_secretariat || ""
      } else if (organe === "sous_comite") {
        libelleOrgane = selectedSousComite?.nom_sous_comite || ""
      } else if (organe === "section") {
        libelleOrgane = nomSection
      }

      const response = await fetch(`${API_BASE_URL}?action=create_tresorerie`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matricule_president: matriculePresident,
          organe,
          libelle_organe: libelleOrgane,
          secretariat_id: selectedSecretariat?.id || null,
          sous_comite_id: organe === "sous_comite" || organe === "section" ? selectedSousComite?.id : null,
          nom_section: organe === "section" ? nomSection : null,
          mandat_debut: mandatDebut,
          mandat_fin: mandatFin,
          created_by: userMatricule,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setSuccess("Trésorerie créée avec succès!")
        setTimeout(() => {
          setShowModal(false)
          loadMyTresoreries()
          router.push(`/gestion/tresorerie/${data.id}`)
        }, 1500)
      } else {
        setError(data.error)
      }
    } catch (err) {
      setError("Erreur lors de la création de la trésorerie")
    } finally {
      setLoading(false)
    }
  }

  const openCreateModal = () => {
    setShowModal(true)
    setStep("president")
    setError(null)
    setSuccess(null)
    setMatriculePresident("")
    setPresidentInfo(null)
    setOrgane("")
    setSelectedSecretariat(null)
    setSelectedSousComite(null)
    setNomSection("")
    setMandatDebut("")
    setMandatFin("")
    setChoiceAction(null)
    setSelectedTresorerie(null)
  }

  const closeModal = () => {
    setShowModal(false)
    loadMyTresoreries()
  }

  const renderTresorerieItem = ({ item }: { item: Tresorerie }) => (
    <TouchableOpacity
      style={styles.tresorerieCard}
      onPress={() => router.push(`/gestion/tresorerie/${item.id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.cardIconContainer}>
        <Ionicons name="business" size={24} color="#0A7C58" />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle}>{item.libelle_organe}</Text>
        <Text style={styles.cardSubtitle}>{item.organe}</Text>
        <View style={styles.cardFooter}>
          <View style={styles.cardMeta}>
            <Ionicons name="calendar" size={14} color="#6B7280" />
            <Text style={styles.cardMetaText}>
              {item.mandat_debut} - {item.mandat_fin}
            </Text>
          </View>
          <View style={[styles.badge, item.droit === "ecriture" ? styles.badgeWrite : styles.badgeRead]}>
            <Text style={[styles.badgeText, item.droit === "ecriture" ? styles.badgeTextWrite : styles.badgeTextRead]}>
              {item.droit === "ecriture" ? "Écriture" : "Lecture"}
            </Text>
          </View>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
    </TouchableOpacity>
  )

  const renderOrganeOptions = () => {
    const options = [
      { label: "Secrétariat", value: "secretariat" },
      { label: "Sous-comité", value: "sous_comite" },
      { label: "Section", value: "section" },
    ]

    return (
      <View style={styles.radioGroup}>
        {options.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[styles.radioOption, organe === option.value && styles.radioOptionSelected]}
            onPress={() => {
              setOrgane(option.value as OrganeType)
              setSelectedSecretariat(null)
              setSelectedSousComite(null)
              setNomSection("")
            }}
          >
            <Ionicons
              name={organe === option.value ? "radio-button-on" : "radio-button-off"}
              size={20}
              color={organe === option.value ? "#0A7C58" : "#9CA3AF"}
            />
            <Text style={styles.radioText}>{option.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    )
  }

  const PickerModal = ({
    visible,
    onClose,
    title,
    data,
    renderItem,
    keyExtractor,
    loading: isLoading,
  }: {
    visible: boolean
    onClose: () => void
    title: string
    data: any[]
    renderItem: ({ item }: { item: any }) => React.ReactElement
    keyExtractor: (item: any) => string
    loading?: boolean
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
          {isLoading ? (
            <View style={styles.pickerLoading}>
              <ActivityIndicator size="large" color="#0A7C58" />
              <Text style={styles.loadingText}>Chargement...</Text>
            </View>
          ) : data.length === 0 ? (
            <View style={styles.pickerEmpty}>
              <Ionicons name="alert-circle-outline" size={48} color="#9CA3AF" />
              <Text style={styles.pickerEmptyText}>Aucun élément disponible</Text>
            </View>
          ) : (
            <FlatList
              data={data}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
              style={styles.pickerList}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </View>
    </Modal>
  )

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0A7C58" />
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle}>Trésorerie</Text>
              <Text style={styles.headerSubtitle}>Gérez vos trésoreries</Text>
            </View>
            <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
              <Ionicons name="add" size={24} color="#0A7C58" />
            </TouchableOpacity>
          </View>
        </View>

        {/* CONTENT */}
        {loadingList ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0A7C58" />
            <Text style={styles.loadingText}>Chargement...</Text>
          </View>
        ) : myTresoreries.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="wallet" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Aucune trésorerie</Text>
            <Text style={styles.emptyText}>
              Vous n'avez accès à aucune trésorerie pour le moment. Créez-en une nouvelle ou demandez l'accès.
            </Text>
            <TouchableOpacity style={styles.emptyButton} onPress={openCreateModal}>
              <Text style={styles.emptyButtonText}>Créer une trésorerie</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={myTresoreries}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderTresorerieItem}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#0A7C58"]} />}
          />
        )}

        {/* MODAL CRÉATION */}
        <Modal visible={showModal} animationType="slide" transparent onRequestClose={closeModal}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleContainer}>
                  <Ionicons name="wallet" size={24} color="#0A7C58" />
                  <Text style={styles.modalTitle}>
                    {step === "president" && "Matricule du président"}
                    {step === "choice" && "Choisissez une action"}
                    {step === "create" && "Créer une trésorerie"}
                    {step === "access" && "Demande envoyée"}
                  </Text>
                </View>
                <TouchableOpacity onPress={closeModal}>
                  <Ionicons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                {error && (
                  <View style={styles.alertError}>
                    <Ionicons name="alert-circle" size={16} color="#DC2626" />
                    <Text style={styles.alertText}>{error}</Text>
                  </View>
                )}

                {success && (
                  <View style={styles.alertSuccess}>
                    <Ionicons name="checkmark-circle" size={16} color="#059669" />
                    <Text style={styles.alertTextSuccess}>{success}</Text>
                  </View>
                )}

                {/* ÉTAPE 1: Matricule du président */}
                {step === "president" && (
                  <View style={styles.stepContainer}>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Matricule du Président</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="XXX-XXX-XX-XXX"
                        placeholderTextColor="#9CA3AF"
                        value={matriculePresident}
                        onChangeText={handleMatriculeChange}
                        maxLength={14}
                        editable={!verifying}
                        autoCapitalize="characters"
                      />
                      <Text style={styles.hint}>Format: 3 caractères - 3 chiffres - 2 lettres - 3 chiffres</Text>
                    </View>

                    {presidentInfo && (
                      <View style={styles.presidentCard}>
                        <Image
                          source={{
                            uri: presidentInfo.photo_membre || "https://randomuser.me/api/portraits/men/32.jpg",
                          }}
                          style={styles.presidentImage}
                        />
                        <View style={styles.presidentInfo}>
                          <Text style={styles.presidentName}>
                            {presidentInfo.prenom} {presidentInfo.nom}
                          </Text>
                          <Text style={styles.presidentMeta}>
                            {presidentInfo.qualite_membre} - {presidentInfo.region}
                          </Text>
                        </View>
                      </View>
                    )}

                    <TouchableOpacity
                      style={[styles.button, (matriculePresident.length < 14 || verifying) && styles.buttonDisabled]}
                      onPress={verifyPresident}
                      disabled={matriculePresident.length < 14 || verifying}
                    >
                      {verifying ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.buttonText}>Vérifier</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {/* ÉTAPE 2: Choix */}
                {step === "choice" && (
                  <View style={styles.stepContainer}>
                    <View style={styles.alertInfo}>
                      <Ionicons name="alert-circle" size={16} color="#3B82F6" />
                      <Text style={styles.alertTextInfo}>
                        Une ou plusieurs trésoreries existent déjà pour ce président
                      </Text>
                    </View>

                    <View style={styles.radioGroup}>
                      <TouchableOpacity
                        style={[styles.radioOption, choiceAction === "integrate" && styles.radioOptionSelected]}
                        onPress={() => setChoiceAction("integrate")}
                      >
                        <Ionicons
                          name={choiceAction === "integrate" ? "radio-button-on" : "radio-button-off"}
                          size={20}
                          color={choiceAction === "integrate" ? "#0A7C58" : "#9CA3AF"}
                        />
                        <Text style={styles.radioText}>Intégrer une trésorerie existante</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.radioOption, choiceAction === "create" && styles.radioOptionSelected]}
                        onPress={() => setChoiceAction("create")}
                      >
                        <Ionicons
                          name={choiceAction === "create" ? "radio-button-on" : "radio-button-off"}
                          size={20}
                          color={choiceAction === "create" ? "#0A7C58" : "#9CA3AF"}
                        />
                        <Text style={styles.radioText}>Créer une nouvelle trésorerie</Text>
                      </TouchableOpacity>
                    </View>

                    {choiceAction === "integrate" && (
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Sélectionnez une trésorerie</Text>
                        <View style={styles.tresorerieList}>
                          {existingTresoreries.map((t) => (
                            <TouchableOpacity
                              key={t.id}
                              style={[
                                styles.tresorerieOption,
                                selectedTresorerie === t.id && styles.tresorerieOptionSelected,
                              ]}
                              onPress={() => setSelectedTresorerie(t.id)}
                            >
                              <View style={styles.optionContent}>
                                <Text style={styles.optionTitle}>{t.libelle_organe}</Text>
                                <Text style={styles.optionSubtitle}>
                                  {t.organe} - Mandat: {t.mandat_debut} à {t.mandat_fin}
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.statusBadge,
                                  t.statut === "actif" ? styles.statusActive : styles.statusInactive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.statusText,
                                    t.statut === "actif" ? styles.statusTextActive : styles.statusTextInactive,
                                  ]}
                                >
                                  {t.statut}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    )}

                    <View style={styles.buttonRow}>
                      <TouchableOpacity style={styles.buttonOutline} onPress={() => setStep("president")}>
                        <Text style={styles.buttonOutlineText}>Retour</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.button,
                          styles.buttonFlex,
                          (!choiceAction || (choiceAction === "integrate" && !selectedTresorerie) || loading) &&
                            styles.buttonDisabled,
                        ]}
                        onPress={handleChoice}
                        disabled={!choiceAction || (choiceAction === "integrate" && !selectedTresorerie) || loading}
                      >
                        {loading ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text style={styles.buttonText}>Continuer</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* ÉTAPE 3: Création */}
                {step === "create" && (
                  <View style={styles.stepContainer}>
                    <View style={styles.inputGroup}>
                      <Text style={styles.label}>Type d'organe</Text>
                      {renderOrganeOptions()}
                    </View>

                    {organe === "secretariat" && (
                      <View style={styles.inputGroup}>
                        <Text style={styles.label}>Secrétariat *</Text>
                        <TouchableOpacity style={styles.selectButton} onPress={() => setSecretariatPickerVisible(true)}>
                          <Text style={selectedSecretariat ? styles.selectButtonTextSelected : styles.selectButtonText}>
                            {selectedSecretariat ? selectedSecretariat.nom_secretariat : "Sélectionner un secrétariat"}
                          </Text>
                          <Ionicons name="chevron-down" size={20} color="#6B7280" />
                        </TouchableOpacity>
                      </View>
                    )}

                    {organe === "sous_comite" && (
                      <>
                        <View style={styles.inputGroup}>
                          <Text style={styles.label}>Secrétariat *</Text>
                          <TouchableOpacity
                            style={styles.selectButton}
                            onPress={() => setSecretariatPickerVisible(true)}
                          >
                            <Text
                              style={selectedSecretariat ? styles.selectButtonTextSelected : styles.selectButtonText}
                            >
                              {selectedSecretariat
                                ? selectedSecretariat.nom_secretariat
                                : "Sélectionner un secrétariat"}
                            </Text>
                            <Ionicons name="chevron-down" size={20} color="#6B7280" />
                          </TouchableOpacity>
                        </View>

                        {selectedSecretariat && (
                          <View style={styles.inputGroup}>
                            <Text style={styles.label}>Sous-comité *</Text>
                            <TouchableOpacity
                              style={styles.selectButton}
                              onPress={() => setSousComitePickerVisible(true)}
                            >
                              <Text
                                style={selectedSousComite ? styles.selectButtonTextSelected : styles.selectButtonText}
                              >
                                {selectedSousComite
                                  ? selectedSousComite.nom_sous_comite
                                  : "Sélectionner un sous-comité"}
                              </Text>
                              <Ionicons name="chevron-down" size={20} color="#6B7280" />
                            </TouchableOpacity>
                            {filteredSousComites.length === 0 && (
                              <Text style={styles.hintWarning}>Aucun sous-comité disponible pour ce secrétariat</Text>
                            )}
                          </View>
                        )}
                      </>
                    )}

                    {organe === "section" && (
                      <>
                        <View style={styles.inputGroup}>
                          <Text style={styles.label}>Secrétariat *</Text>
                          <TouchableOpacity
                            style={styles.selectButton}
                            onPress={() => setSecretariatPickerVisible(true)}
                          >
                            <Text
                              style={selectedSecretariat ? styles.selectButtonTextSelected : styles.selectButtonText}
                            >
                              {selectedSecretariat
                                ? selectedSecretariat.nom_secretariat
                                : "Sélectionner un secrétariat"}
                            </Text>
                            <Ionicons name="chevron-down" size={20} color="#6B7280" />
                          </TouchableOpacity>
                        </View>

                        {selectedSecretariat && (
                          <View style={styles.inputGroup}>
                            <Text style={styles.label}>Sous-comité *</Text>
                            <TouchableOpacity
                              style={styles.selectButton}
                              onPress={() => setSousComitePickerVisible(true)}
                            >
                              <Text
                                style={selectedSousComite ? styles.selectButtonTextSelected : styles.selectButtonText}
                              >
                                {selectedSousComite
                                  ? selectedSousComite.nom_sous_comite
                                  : "Sélectionner un sous-comité"}
                              </Text>
                              <Ionicons name="chevron-down" size={20} color="#6B7280" />
                            </TouchableOpacity>
                            {filteredSousComites.length === 0 && (
                              <Text style={styles.hintWarning}>Aucun sous-comité disponible pour ce secrétariat</Text>
                            )}
                          </View>
                        )}

                        {selectedSousComite && (
                          <View style={styles.inputGroup}>
                            <Text style={styles.label}>Nom de la section *</Text>
                            <TextInput
                              style={styles.input}
                              placeholder="Entrez le nom de la section"
                              placeholderTextColor="#9CA3AF"
                              value={nomSection}
                              onChangeText={setNomSection}
                            />
                          </View>
                        )}
                      </>
                    )}

                    {organe && (
                      <View style={styles.dateRow}>
                        <View style={styles.dateInput}>
                          <Text style={styles.label}>Début du mandat *</Text>
                          <TouchableOpacity
                            style={styles.selectButton}
                            onPress={() => setAnneeDebutPickerVisible(true)}
                          >
                            <Text style={mandatDebut ? styles.selectButtonTextSelected : styles.selectButtonText}>
                              {mandatDebut || "Sélectionner"}
                            </Text>
                            <Ionicons name="chevron-down" size={20} color="#6B7280" />
                          </TouchableOpacity>
                        </View>
                        <View style={styles.dateInput}>
                          <Text style={styles.label}>Fin du mandat *</Text>
                          <TouchableOpacity style={styles.selectButton} onPress={() => setAnneeFinPickerVisible(true)}>
                            <Text style={mandatFin ? styles.selectButtonTextSelected : styles.selectButtonText}>
                              {mandatFin || "Sélectionner"}
                            </Text>
                            <Ionicons name="chevron-down" size={20} color="#6B7280" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={styles.buttonOutline}
                        onPress={() => setStep(existingTresoreries.length > 0 ? "choice" : "president")}
                      >
                        <Text style={styles.buttonOutlineText}>Retour</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.button, styles.buttonFlex, loading && styles.buttonDisabled]}
                        onPress={createTresorerie}
                        disabled={loading}
                      >
                        {loading ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text style={styles.buttonText}>Créer</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* ÉTAPE 4: Accès */}
                {step === "access" && (
                  <View style={styles.successContainer}>
                    <Ionicons name="time" size={64} color="#F59E0B" />
                    <Text style={styles.successTitle}>Demande envoyée</Text>
                    <Text style={styles.successText}>
                      Votre demande d'accès a été envoyée au président. Vous recevrez une notification une fois qu'il
                      aura accepté et attribué vos droits.
                    </Text>
                    <TouchableOpacity style={styles.button} onPress={closeModal}>
                      <Text style={styles.buttonText}>Fermer</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        <PickerModal
          visible={secretariatPickerVisible}
          onClose={() => setSecretariatPickerVisible(false)}
          title="Sélectionner un secrétariat"
          data={secretariats}
          loading={loadingSecretariats}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }: { item: Secretariat }) => (
            <TouchableOpacity
              style={[styles.pickerItem, selectedSecretariat?.id === item.id && styles.pickerItemSelected]}
              onPress={() => {
                setSelectedSecretariat(item)
                setSecretariatPickerVisible(false)
              }}
            >
              <View style={styles.pickerItemContent}>
                <Text style={styles.pickerItemTitle}>{item.nom_secretariat}</Text>
                {item.region_secretariat && <Text style={styles.pickerItemSubtitle}>{item.region_secretariat}</Text>}
              </View>
              {selectedSecretariat?.id === item.id && <Ionicons name="checkmark-circle" size={24} color="#0A7C58" />}
            </TouchableOpacity>
          )}
        />

        <PickerModal
          visible={sousComitePickerVisible}
          onClose={() => setSousComitePickerVisible(false)}
          title="Sélectionner un sous-comité"
          data={filteredSousComites}
          loading={loadingSousComites}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }: { item: SousComite }) => (
            <TouchableOpacity
              style={[styles.pickerItem, selectedSousComite?.id === item.id && styles.pickerItemSelected]}
              onPress={() => {
                setSelectedSousComite(item)
                setSousComitePickerVisible(false)
              }}
            >
              <View style={styles.pickerItemContent}>
                <Text style={styles.pickerItemTitle}>{item.nom_sous_comite}</Text>
                {item.secretariat && <Text style={styles.pickerItemSubtitle}>{item.secretariat}</Text>}
              </View>
              {selectedSousComite?.id === item.id && <Ionicons name="checkmark-circle" size={24} color="#0A7C58" />}
            </TouchableOpacity>
          )}
        />

        <PickerModal
          visible={anneeDebutPickerVisible}
          onClose={() => setAnneeDebutPickerVisible(false)}
          title="Année de début du mandat"
          data={ANNEES}
          keyExtractor={(item) => item}
          renderItem={({ item }: { item: string }) => (
            <TouchableOpacity
              style={[styles.pickerItem, mandatDebut === item && styles.pickerItemSelected]}
              onPress={() => {
                setMandatDebut(item)
                setAnneeDebutPickerVisible(false)
              }}
            >
              <Text style={styles.pickerItemTitle}>{item}</Text>
              {mandatDebut === item && <Ionicons name="checkmark-circle" size={24} color="#0A7C58" />}
            </TouchableOpacity>
          )}
        />

        <PickerModal
          visible={anneeFinPickerVisible}
          onClose={() => setAnneeFinPickerVisible(false)}
          title="Année de fin du mandat"
          data={ANNEES}
          keyExtractor={(item) => item}
          renderItem={({ item }: { item: string }) => (
            <TouchableOpacity
              style={[styles.pickerItem, mandatFin === item && styles.pickerItemSelected]}
              onPress={() => {
                setMandatFin(item)
                setAnneeFinPickerVisible(false)
              }}
            >
              <Text style={styles.pickerItemTitle}>{item}</Text>
              {mandatFin === item && <Ionicons name="checkmark-circle" size={24} color="#0A7C58" />}
            </TouchableOpacity>
          )}
        />
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  header: {
    backgroundColor: "#0A7C58",
    paddingTop: 48,
    paddingBottom: 24,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
  },
  headerSubtitle: {
    color: "#D1FAE5",
    fontSize: 14,
    marginTop: 2,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    color: "#6B7280",
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    color: "#6B7280",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: "#0A7C58",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  tresorerieCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
    marginBottom: 12,
  },
  cardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#D1FAE5",
    justifyContent: "center",
    alignItems: "center",
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 8,
    textTransform: "capitalize",
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cardMetaText: {
    fontSize: 12,
    color: "#6B7280",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeRead: {
    backgroundColor: "#DBEAFE",
  },
  badgeWrite: {
    backgroundColor: "#D1FAE5",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  badgeTextRead: {
    color: "#1E40AF",
  },
  badgeTextWrite: {
    color: "#059669",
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
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
  },
  modalBody: {
    padding: 20,
  },
  alertError: {
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  alertSuccess: {
    backgroundColor: "#D1FAE5",
    borderWidth: 1,
    borderColor: "#6EE7B7",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  alertInfo: {
    backgroundColor: "#DBEAFE",
    borderWidth: 1,
    borderColor: "#93C5FD",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  alertText: {
    fontSize: 14,
    color: "#DC2626",
    flex: 1,
  },
  alertTextSuccess: {
    fontSize: 14,
    color: "#059669",
    flex: 1,
  },
  alertTextInfo: {
    fontSize: 14,
    color: "#1E40AF",
    flex: 1,
  },
  stepContainer: {
    gap: 16,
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
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111827",
  },
  hint: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  hintWarning: {
    fontSize: 12,
    color: "#F59E0B",
    marginTop: 4,
  },
  presidentCard: {
    backgroundColor: "#D1FAE5",
    borderWidth: 1,
    borderColor: "#6EE7B7",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 16,
  },
  presidentImage: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  presidentInfo: {
    flex: 1,
  },
  presidentName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  presidentMeta: {
    fontSize: 14,
    color: "#6B7280",
  },
  button: {
    backgroundColor: "#0A7C58",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonFlex: {
    flex: 1,
  },
  buttonDisabled: {
    backgroundColor: "#D1D5DB",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  buttonOutline: {
    flex: 1,
    borderWidth: 2,
    borderColor: "#0A7C58",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonOutlineText: {
    color: "#0A7C58",
    fontSize: 16,
    fontWeight: "600",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  radioGroup: {
    gap: 8,
  },
  radioOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
  },
  radioOptionSelected: {
    borderColor: "#0A7C58",
    backgroundColor: "#F0FDF4",
  },
  radioText: {
    fontSize: 16,
    color: "#111827",
  },
  tresorerieList: {
    gap: 8,
  },
  tresorerieOption: {
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tresorerieOptionSelected: {
    borderColor: "#0A7C58",
    backgroundColor: "#D1FAE5",
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  optionSubtitle: {
    fontSize: 14,
    color: "#6B7280",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusActive: {
    backgroundColor: "#D1FAE5",
  },
  statusInactive: {
    backgroundColor: "#FEE2E2",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusTextActive: {
    color: "#059669",
  },
  statusTextInactive: {
    color: "#DC2626",
  },
  selectButton: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectButtonText: {
    fontSize: 16,
    color: "#9CA3AF",
  },
  selectButtonTextSelected: {
    fontSize: 16,
    color: "#111827",
  },
  dateRow: {
    flexDirection: "row",
    gap: 12,
  },
  dateInput: {
    flex: 1,
  },
  successContainer: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },
  successText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    paddingHorizontal: 20,
  },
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
    color: "#111827",
  },
  pickerList: {
    padding: 16,
  },
  pickerLoading: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerEmpty: {
    padding: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerEmptyText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 12,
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
    borderColor: "#0A7C58",
    backgroundColor: "#F0FDF4",
  },
  pickerItemContent: {
    flex: 1,
  },
  pickerItemTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#111827",
  },
  pickerItemSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 2,
  },
})
