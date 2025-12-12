"use client"

import type React from "react"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useRouter } from "expo-router"
import { useEffect, useState } from "react"
import {
    ActivityIndicator,
    FlatList,
    Image,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"

const API_BASE_URL = "https://sogetrag.com/apistage/bureau-api.php"
const API_VERIFY_URL = "https://sogetrag.com/api/update_payment_status.php"
const SECRETARIATS_API_URL = "https://sogetrag.com/apistage/mes_secretariats_api.php"
const SOUS_COMITES_API_URL = "https://sogetrag.com/apistage/sous-comites-api.php"

interface Bureau {
  id: number
  libelle_organe: string
  organe: string
  type_bureau: "principal" | "cellule_feminine"
  mandat_debut: string
  mandat_fin: string
  nb_membres?: number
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

type StepType = "president" | "choice" | "create"
type OrganeType = "secretariat" | "sous_comite" | "section" | "ce" | ""

const currentYear = new Date().getFullYear()
const ANNEES = Array.from({ length: currentYear - 2015 + 6 }, (_, i) => (2015 + i).toString())

export default function BureauScreen() {
  const router = useRouter()
  const [step, setStep] = useState<StepType>("president")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // Données du président
  const [matriculePresident, setMatriculePresident] = useState("")
  const [presidentInfo, setPresidentInfo] = useState<any>(null)
  const [verifying, setVerifying] = useState(false)

  // Bureaux existants du président
  const [existingBureaux, setExistingBureaux] = useState<Bureau[]>([])
  const [choiceAction, setChoiceAction] = useState<"create" | null>(null)

  // Bureaux créés par l'utilisateur connecté
  const [myBureaux, setMyBureaux] = useState<Bureau[]>([])
  const [loadingList, setLoadingList] = useState(true)

  // Données des secrétariats et sous-comités
  const [secretariats, setSecretariats] = useState<Secretariat[]>([])
  const [sousComites, setSousComites] = useState<SousComite[]>([])
  const [filteredSousComites, setFilteredSousComites] = useState<SousComite[]>([])

  // Données de création
  const [organe, setOrgane] = useState<OrganeType>("")
  const [selectedSecretariat, setSelectedSecretariat] = useState<Secretariat | null>(null)
  const [selectedSousComite, setSelectedSousComite] = useState<SousComite | null>(null)
  const [nomSection, setNomSection] = useState("")
  const [mandatDebut, setMandatDebut] = useState("")
  const [mandatFin, setMandatFin] = useState("")
  const [typeBureau, setTypeBureau] = useState<"principal" | "cellule_feminine">("principal")

  // User matricule
  const [userMatricule, setUserMatricule] = useState("")

  const [secretariatPickerVisible, setSecretariatPickerVisible] = useState(false)
  const [sousComitePickerVisible, setSousComitePickerVisible] = useState(false)
  const [anneeDebutPickerVisible, setAnneeDebutPickerVisible] = useState(false)
  const [anneeFinPickerVisible, setAnneeFinPickerVisible] = useState(false)
  const [typeBureauPickerVisible, setTypeBureauPickerVisible] = useState(false)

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
        const matricule = data.infos?.matricule_gen || data.infos?.matricule || ""
        setUserMatricule(matricule)
        if (matricule) {
          loadMyBureaux(matricule)
        } else {
          setLoadingList(false)
        }
      } else {
        setLoadingList(false)
      }
    } catch {
      setLoadingList(false)
    }
  }

  const fetchSecretariats = async () => {
    try {
      const response = await fetch(`${SECRETARIATS_API_URL}?action=list&t=${Date.now()}`)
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
      const response = await fetch(`${SOUS_COMITES_API_URL}?action=listall&r=${Math.random()}`)
      const data = await response.json()
      if (Array.isArray(data)) {
        setSousComites(data)
      }
    } catch (error) {
      console.error("Erreur fetch sous-comités:", error)
    }
  }

  const loadMyBureaux = async (matricule?: string) => {
    const mat = matricule || userMatricule
    if (!mat) return

    setLoadingList(true)
    try {
      const response = await fetch(`${API_BASE_URL}?action=list_bureaux&matricule=${mat}&t=${Date.now()}`)
      const data = await response.json()
      if (data.success) {
        setMyBureaux(data.bureaux || [])
      }
    } catch (err) {
      console.error("Erreur chargement bureaux:", err)
    } finally {
      setLoadingList(false)
      setRefreshing(false)
    }
  }

  const onRefresh = () => {
    setRefreshing(true)
    loadMyBureaux()
  }

  const handleMatriculeChange = (text: string) => {
    let raw = text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (raw.length > 3) raw = raw.slice(0, 3) + "-" + raw.slice(3)
    if (raw.length > 7) raw = raw.slice(0, 7) + "-" + raw.slice(7)
    if (raw.length > 10) raw = raw.slice(0, 10) + "-" + raw.slice(10, 13)
    setMatriculePresident(raw.slice(0, 14))
  }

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
        `${API_BASE_URL}?action=check_bureau&matricule_president=${matriculePresident}&t=${Date.now()}`,
      )
      const checkData = await checkResponse.json()

      if (checkData.success && checkData.exists) {
        setExistingBureaux(checkData.bureaux)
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
    if (choiceAction === "create") {
      setStep("create")
    }
  }

  const createBureau = async () => {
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
      let libelleOrgane = ""
      if (organe === "secretariat") {
        libelleOrgane = selectedSecretariat?.nom_secretariat || ""
      } else if (organe === "sous_comite") {
        libelleOrgane = selectedSousComite?.nom_sous_comite || ""
      } else if (organe === "section") {
        libelleOrgane = nomSection
      } else if (organe === "ce") {
        libelleOrgane = "Comité Exécutif"
      }

      const response = await fetch(`${API_BASE_URL}?action=create_bureau`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matricule_president: matriculePresident,
          organe,
          libelle_organe: libelleOrgane,
          type_bureau: typeBureau,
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
        setSuccess("Bureau créé avec succès!")
        setTimeout(() => {
          setShowModal(false)
          loadMyBureaux()
          router.push(`/bureau/${data.id}`)
        }, 1500)
      } else {
        setError(data.error)
      }
    } catch (err) {
      setError("Erreur lors de la création du bureau")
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
    setTypeBureau("principal")
    setChoiceAction(null)
  }

  const closeModal = () => {
    setShowModal(false)
    loadMyBureaux()
  }

  const getTypeBureauLabel = (type: string) => {
    return type === "principal" ? "Bureau Principal" : "Cellule Féminine"
  }

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="people-outline" size={64} color="#9CA3AF" />
      <Text style={styles.emptyTitle}>Aucun bureau</Text>
      <Text style={styles.emptyText}>
        Vous n'avez créé aucun bureau pour le moment. Créez-en un nouveau pour commencer.
      </Text>
      <TouchableOpacity style={styles.primaryButton} onPress={openCreateModal}>
        <Text style={styles.primaryButtonText}>Créer un bureau</Text>
      </TouchableOpacity>
    </View>
  )

  const renderBureauCard = (bureau: Bureau) => (
    <TouchableOpacity key={bureau.id} style={styles.card} onPress={() => router.push(`/bureau/${bureau.id}`)}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <View style={styles.iconContainer}>
            <Ionicons name="business-outline" size={20} color="#059669" />
          </View>
          <View style={styles.cardTitleContainer}>
            <Text style={styles.cardTitle}>{bureau.libelle_organe}</Text>
            <Text style={styles.cardSubtitle}>{bureau.organe.replace("_", " ")}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.dateContainer}>
          <Ionicons name="calendar-outline" size={16} color="#6B7280" />
          <Text style={styles.dateText}>
            {bureau.mandat_debut} - {bureau.mandat_fin}
          </Text>
        </View>
        <View style={[styles.badge, bureau.type_bureau === "principal" ? styles.badgePrimary : styles.badgeSecondary]}>
          <Text
            style={[
              styles.badgeText,
              bureau.type_bureau === "principal" ? styles.badgeTextPrimary : styles.badgeTextSecondary,
            ]}
          >
            {getTypeBureauLabel(bureau.type_bureau)}
          </Text>
        </View>
      </View>

      {bureau.nb_membres !== undefined && (
        <View style={styles.membersContainer}>
          <Ionicons name="people-outline" size={16} color="#6B7280" />
          <Text style={styles.membersText}>{bureau.nb_membres} membre(s)</Text>
        </View>
      )}
    </TouchableOpacity>
  )

  const renderRadioOption = (value: string, label: string, currentValue: string, onSelect: (v: string) => void) => (
    <TouchableOpacity style={styles.radioOption} onPress={() => onSelect(value)}>
      <View style={[styles.radioCircle, currentValue === value && styles.radioCircleSelected]}>
        {currentValue === value && <View style={styles.radioInner} />}
      </View>
      <Text style={styles.radioLabel}>{label}</Text>
    </TouchableOpacity>
  )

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
      <View style={styles.pickerModalOverlay}>
        <View style={styles.pickerModal}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#374151" />
            </TouchableOpacity>
          </View>
          {isLoading ? (
            <View style={styles.pickerLoading}>
              <ActivityIndicator size="large" color="#059669" />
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
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Gestion des Bureaux</Text>
          <Text style={styles.headerSubtitle}>Gérez vos bureaux AEEMCI</Text>
        </View>
        <TouchableOpacity style={styles.headerButton} onPress={openCreateModal}>
          <Ionicons name="add" size={20} color="#059669" />
          <Text style={styles.headerButtonText}>Créer</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {loadingList ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#059669" />
          <Text style={styles.loadingText}>Chargement...</Text>
        </View>
      ) : myBureaux.length === 0 ? (
        renderEmptyState()
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} />}
        >
          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>Mes bureaux ({myBureaux.length})</Text>
            <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
              <Ionicons name="refresh" size={18} color="#059669" />
              <Text style={styles.refreshText}>Actualiser</Text>
            </TouchableOpacity>
          </View>

          {myBureaux.map(renderBureauCard)}
        </ScrollView>
      )}

      {/* Modal de création */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Ionicons name="people" size={20} color="#059669" />
                <Text style={styles.modalTitle}>
                  {step === "president" && "Matricule du président"}
                  {step === "choice" && "Bureaux existants"}
                  {step === "create" && "Créer un bureau"}
                </Text>
              </View>
              <TouchableOpacity onPress={closeModal}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {error && (
                <View style={styles.alertError}>
                  <Ionicons name="alert-circle" size={20} color="#DC2626" />
                  <Text style={styles.alertErrorText}>{error}</Text>
                </View>
              )}

              {success && (
                <View style={styles.alertSuccess}>
                  <Ionicons name="checkmark-circle" size={20} color="#059669" />
                  <Text style={styles.alertSuccessText}>{success}</Text>
                </View>
              )}

              {/* Étape 1: Matricule du président */}
              {step === "president" && (
                <View style={styles.stepContent}>
                  <Text style={styles.label}>Matricule du Président</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="XXX-XXX-XX-XXX"
                    value={matriculePresident}
                    onChangeText={handleMatriculeChange}
                    maxLength={14}
                    autoCapitalize="characters"
                    editable={!verifying}
                  />
                  <Text style={styles.helperText}>Format: 3 caractères - 3 chiffres - 2 lettres - 3 chiffres</Text>

                  {presidentInfo && (
                    <View style={styles.presidentCard}>
                      <Image
                        source={{ uri: presidentInfo.photo_membre || "https://via.placeholder.com/48" }}
                        style={styles.presidentImage}
                      />
                      <View>
                        <Text style={styles.presidentName}>
                          {presidentInfo.prenom} {presidentInfo.nom}
                        </Text>
                        <Text style={styles.presidentInfo}>
                          {presidentInfo.qualite_membre} - {presidentInfo.region}
                        </Text>
                      </View>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      (matriculePresident.length < 14 || verifying) && styles.buttonDisabled,
                    ]}
                    onPress={verifyPresident}
                    disabled={matriculePresident.length < 14 || verifying}
                  >
                    {verifying ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Vérifier</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Étape 2: Choix (si bureaux existants) */}
              {step === "choice" && (
                <View style={styles.stepContent}>
                  <View style={styles.alertWarning}>
                    <Ionicons name="alert-circle" size={20} color="#D97706" />
                    <Text style={styles.alertWarningText}>Un ou plusieurs bureaux existent déjà pour ce président</Text>
                  </View>

                  {existingBureaux.map((b) => (
                    <View key={b.id} style={styles.existingBureauCard}>
                      <View>
                        <Text style={styles.existingBureauName}>{b.libelle_organe}</Text>
                        <Text style={styles.existingBureauInfo}>
                          {getTypeBureauLabel(b.type_bureau)} - Mandat: {b.mandat_debut} à {b.mandat_fin}
                        </Text>
                      </View>
                      <View style={styles.badgeSmall}>
                        <Text style={styles.badgeSmallText}>{b.statut}</Text>
                      </View>
                    </View>
                  ))}

                  {renderRadioOption("create", "Créer un nouveau bureau", choiceAction || "", (v) =>
                    setChoiceAction(v as "create"),
                  )}

                  <View style={styles.buttonRow}>
                    <TouchableOpacity style={styles.secondaryButton} onPress={() => setStep("president")}>
                      <Text style={styles.secondaryButtonText}>Retour</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.primaryButton, styles.flex1, !choiceAction && styles.buttonDisabled]}
                      onPress={handleChoice}
                      disabled={!choiceAction}
                    >
                      <Text style={styles.primaryButtonText}>Continuer</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Étape 3: Création */}
              {step === "create" && (
                <View style={styles.stepContent}>
                  <Text style={styles.label}>Type d'organe</Text>
                  {renderRadioOption("ce", "Comité Exécutif", organe, (v) => {
                    setOrgane(v as OrganeType)
                    setSelectedSecretariat(null)
                    setSelectedSousComite(null)
                    setNomSection("")
                  })}
                  {renderRadioOption("secretariat", "Secrétariat", organe, (v) => {
                    setOrgane(v as OrganeType)
                    setSelectedSecretariat(null)
                    setSelectedSousComite(null)
                    setNomSection("")
                  })}
                  {renderRadioOption("sous_comite", "Sous-comité", organe, (v) => {
                    setOrgane(v as OrganeType)
                    setSelectedSecretariat(null)
                    setSelectedSousComite(null)
                    setNomSection("")
                  })}
                  {renderRadioOption("section", "Section", organe, (v) => {
                    setOrgane(v as OrganeType)
                    setSelectedSecretariat(null)
                    setSelectedSousComite(null)
                    setNomSection("")
                  })}

                  {organe !== "" && organe !== "ce" && (
                    <>
                      <Text style={styles.label}>Secrétariat *</Text>
                      <TouchableOpacity style={styles.selectButton} onPress={() => setSecretariatPickerVisible(true)}>
                        <Text style={selectedSecretariat ? styles.selectButtonTextSelected : styles.selectButtonText}>
                          {selectedSecretariat ? selectedSecretariat.nom_secretariat : "Sélectionner un secrétariat"}
                        </Text>
                        <Ionicons name="chevron-down" size={20} color="#6B7280" />
                      </TouchableOpacity>
                    </>
                  )}

                  {(organe === "sous_comite" || organe === "section") && selectedSecretariat && (
                    <>
                      <Text style={styles.label}>Sous-comité *</Text>
                      <TouchableOpacity style={styles.selectButton} onPress={() => setSousComitePickerVisible(true)}>
                        <Text style={selectedSousComite ? styles.selectButtonTextSelected : styles.selectButtonText}>
                          {selectedSousComite ? selectedSousComite.nom_sous_comite : "Sélectionner un sous-comité"}
                        </Text>
                        <Ionicons name="chevron-down" size={20} color="#6B7280" />
                      </TouchableOpacity>
                      {filteredSousComites.length === 0 && (
                        <Text style={styles.warningText}>Aucun sous-comité disponible pour ce secrétariat</Text>
                      )}
                    </>
                  )}

                  {organe === "section" && selectedSousComite && (
                    <>
                      <Text style={styles.label}>Nom de la section *</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Entrez le nom de la section"
                        value={nomSection}
                        onChangeText={setNomSection}
                      />
                    </>
                  )}

                  {organe !== "" && (
                    <>
                      <View style={styles.row}>
                        <View style={styles.halfWidth}>
                          <Text style={styles.label}>Début du mandat *</Text>
                          <TouchableOpacity
                            style={styles.selectButton}
                            onPress={() => setAnneeDebutPickerVisible(true)}
                          >
                            <Text style={mandatDebut ? styles.selectButtonTextSelected : styles.selectButtonText}>
                              {mandatDebut || "Année"}
                            </Text>
                            <Ionicons name="chevron-down" size={20} color="#6B7280" />
                          </TouchableOpacity>
                        </View>
                        <View style={styles.halfWidth}>
                          <Text style={styles.label}>Fin du mandat *</Text>
                          <TouchableOpacity style={styles.selectButton} onPress={() => setAnneeFinPickerVisible(true)}>
                            <Text style={mandatFin ? styles.selectButtonTextSelected : styles.selectButtonText}>
                              {mandatFin || "Année"}
                            </Text>
                            <Ionicons name="chevron-down" size={20} color="#6B7280" />
                          </TouchableOpacity>
                        </View>
                      </View>

                      <Text style={styles.label}>Type de bureau *</Text>
                      <TouchableOpacity style={styles.selectButton} onPress={() => setTypeBureauPickerVisible(true)}>
                        <Text style={styles.selectButtonTextSelected}>
                          {typeBureau === "principal" ? "Bureau Principal" : "Bureau Cellule Féminine"}
                        </Text>
                        <Ionicons name="chevron-down" size={20} color="#6B7280" />
                      </TouchableOpacity>
                    </>
                  )}

                  <View style={styles.buttonRow}>
                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={() => setStep(existingBureaux.length > 0 ? "choice" : "president")}
                    >
                      <Text style={styles.secondaryButtonText}>Retour</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.primaryButton, styles.flex1, loading && styles.buttonDisabled]}
                      onPress={createBureau}
                      disabled={loading}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.primaryButtonText}>Créer le bureau</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Secrétariat Picker Modal */}
      <PickerModal
        visible={secretariatPickerVisible}
        onClose={() => setSecretariatPickerVisible(false)}
        title="Sélectionner un secrétariat"
        data={secretariats}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedSecretariat?.id === item.id && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedSecretariat(item)
              setSecretariatPickerVisible(false)
            }}
          >
            <Text style={[styles.pickerItemText, selectedSecretariat?.id === item.id && styles.pickerItemTextSelected]}>
              {item.nom_secretariat}
            </Text>
            {selectedSecretariat?.id === item.id && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
      />

      {/* Sous-Comité Picker Modal */}
      <PickerModal
        visible={sousComitePickerVisible}
        onClose={() => setSousComitePickerVisible(false)}
        title="Sélectionner un sous-comité"
        data={filteredSousComites}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedSousComite?.id === item.id && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedSousComite(item)
              setSousComitePickerVisible(false)
            }}
          >
            <Text style={[styles.pickerItemText, selectedSousComite?.id === item.id && styles.pickerItemTextSelected]}>
              {item.nom_sous_comite}
            </Text>
            {selectedSousComite?.id === item.id && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
      />

      {/* Année Début Picker Modal */}
      <PickerModal
        visible={anneeDebutPickerVisible}
        onClose={() => setAnneeDebutPickerVisible(false)}
        title="Début du mandat"
        data={ANNEES}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, mandatDebut === item && styles.pickerItemSelected]}
            onPress={() => {
              setMandatDebut(item)
              setAnneeDebutPickerVisible(false)
            }}
          >
            <Text style={[styles.pickerItemText, mandatDebut === item && styles.pickerItemTextSelected]}>{item}</Text>
            {mandatDebut === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
      />

      {/* Année Fin Picker Modal */}
      <PickerModal
        visible={anneeFinPickerVisible}
        onClose={() => setAnneeFinPickerVisible(false)}
        title="Fin du mandat"
        data={ANNEES}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, mandatFin === item && styles.pickerItemSelected]}
            onPress={() => {
              setMandatFin(item)
              setAnneeFinPickerVisible(false)
            }}
          >
            <Text style={[styles.pickerItemText, mandatFin === item && styles.pickerItemTextSelected]}>{item}</Text>
            {mandatFin === item && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
      />

      {/* Type Bureau Picker Modal */}
      <PickerModal
        visible={typeBureauPickerVisible}
        onClose={() => setTypeBureauPickerVisible(false)}
        title="Type de bureau"
        data={[
          { value: "principal", label: "Bureau Principal" },
          { value: "cellule_feminine", label: "Bureau Cellule Féminine" },
        ]}
        keyExtractor={(item) => item.value}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, typeBureau === item.value && styles.pickerItemSelected]}
            onPress={() => {
              setTypeBureau(item.value as "principal" | "cellule_feminine")
              setTypeBureauPickerVisible(false)
            }}
          >
            <Text style={[styles.pickerItemText, typeBureau === item.value && styles.pickerItemTextSelected]}>
              {item.label}
            </Text>
            {typeBureau === item.value && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  header: {
    backgroundColor: "#059669",
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#A7F3D0",
    marginTop: 4,
  },
  headerButton: {
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  headerButtonText: {
    color: "#059669",
    fontWeight: "600",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    color: "#6B7280",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F2937",
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  listTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  refreshText: {
    color: "#059669",
    fontSize: 14,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#D1FAE5",
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitleContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#6B7280",
    textTransform: "capitalize",
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  dateContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    color: "#6B7280",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgePrimary: {
    backgroundColor: "#059669",
  },
  badgeSecondary: {
    backgroundColor: "#E5E7EB",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "500",
  },
  badgeTextPrimary: {
    color: "#fff",
  },
  badgeTextSecondary: {
    color: "#4B5563",
  },
  membersContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  membersText: {
    fontSize: 13,
    color: "#6B7280",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  modalTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
  },
  modalBody: {
    padding: 16,
  },
  stepContent: {
    gap: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: "#374151",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  helperText: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  presidentCard: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  presidentImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  presidentName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#065F46",
  },
  presidentInfo: {
    fontSize: 13,
    color: "#047857",
    marginTop: 2,
  },
  alertError: {
    backgroundColor: "#FEE2E2",
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  alertErrorText: {
    color: "#DC2626",
    flex: 1,
    fontSize: 14,
  },
  alertSuccess: {
    backgroundColor: "#D1FAE5",
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  alertSuccessText: {
    color: "#059669",
    flex: 1,
    fontSize: 14,
  },
  alertWarning: {
    backgroundColor: "#FEF3C7",
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  alertWarningText: {
    color: "#D97706",
    flex: 1,
    fontSize: 14,
  },
  existingBureauCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  existingBureauName: {
    fontSize: 15,
    fontWeight: "500",
    color: "#1F2937",
  },
  existingBureauInfo: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  badgeSmall: {
    backgroundColor: "#E5E7EB",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeSmallText: {
    fontSize: 11,
    fontWeight: "500",
    color: "#4B5563",
  },
  radioOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  radioCircleSelected: {
    borderColor: "#059669",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#059669",
  },
  radioLabel: {
    fontSize: 15,
    color: "#1F2937",
  },
  pickerContainer: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    overflow: "hidden",
  },
  warningText: {
    fontSize: 12,
    color: "#D97706",
    marginTop: 4,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  primaryButton: {
    backgroundColor: "#059669",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  secondaryButton: {
    backgroundColor: "#F3F4F6",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#374151",
    fontSize: 16,
    fontWeight: "500",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  flex1: {
    flex: 1,
  },
  selectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  selectButtonText: {
    fontSize: 16,
    color: "#9CA3AF",
  },
  selectButtonTextSelected: {
    fontSize: 16,
    color: "#111827",
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  pickerModal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "70%",
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
  },
  pickerLoading: {
    padding: 40,
    alignItems: "center",
  },
  pickerEmpty: {
    padding: 40,
    alignItems: "center",
  },
  pickerEmptyText: {
    marginTop: 12,
    fontSize: 14,
    color: "#6B7280",
  },
  pickerList: {
    maxHeight: 400,
  },
  pickerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  pickerItemSelected: {
    backgroundColor: "#ECFDF5",
  },
  pickerItemText: {
    fontSize: 16,
    color: "#374151",
    flex: 1,
  },
  pickerItemTextSelected: {
    color: "#059669",
    fontWeight: "600",
  },
})
