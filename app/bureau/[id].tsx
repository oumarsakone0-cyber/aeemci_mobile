"use client"

import type React from "react"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as FileSystem from "expo-file-system"
import * as Print from "expo-print"
import { useLocalSearchParams, useRouter } from "expo-router"
import * as Sharing from "expo-sharing"
import { useEffect, useState } from "react"
import {
    ActivityIndicator,
    Alert,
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

interface Bureau {
  id: number
  matricule_president: string
  libelle_organe: string
  organe: string
  type_bureau: "principal" | "cellule_feminine"
  mandat_debut: string
  mandat_fin: string
  statut: string
}

interface Membre {
  id: number
  matricule_membre: string
  poste: string
  ordre_affichage: number
  statut: string
  nom?: string
  prenom?: string
  photo?: string
  qualite_membre?: string
}

interface Poste {
  poste: string
  ordre: number
}

const POSTES_SECTION: Poste[] = [
  { poste: "Président", ordre: 1 },
  { poste: "Vice-Président", ordre: 2 },
  { poste: "Vice-Présidente", ordre: 3 },
  { poste: "Commissaire aux Comptes", ordre: 4 },
  { poste: "Secrétaire Général", ordre: 5 },
  { poste: "Secrétaire Général adjoint", ordre: 6 },
  { poste: "Trésorier Général", ordre: 7 },
  { poste: "Trésorier Général adjoint", ordre: 8 },
  { poste: "Délégué Culturel", ordre: 9 },
  { poste: "Délégué Culturel adjoint", ordre: 10 },
  { poste: "Délégué Social", ordre: 11 },
  { poste: "Délégué Social Adjoint", ordre: 12 },
  { poste: "Délégué aux activités Sociales, Sportives et Environnementales", ordre: 13 },
  { poste: "Délégué aux activités Sociales, Sportives et Environnementales adjoint", ordre: 14 },
  { poste: "Délégué à la Mobilisation et à l'Organisation", ordre: 15 },
  { poste: "Délégué à la Mobilisation et à l'Organisation adjoint", ordre: 16 },
  { poste: "Imam", ordre: 17 },
  { poste: "Formateur", ordre: 18 },
  { poste: "Membre d'une Cellule Spécialisée", ordre: 19 },
]

const POSTES_SECRETARIAT: Poste[] = [
  { poste: "Secrétaire Régional", ordre: 1 },
  { poste: "Vice Secrétaire Régional", ordre: 2 },
  { poste: "Secrétaire Régional chargé des Affaires Administratives", ordre: 3 },
  { poste: "Secrétaire Régional chargé des Affaires financières", ordre: 4 },
  { poste: "Secrétaire Régional chargé de la Formation, de la Culture et des questions Idéologiques", ordre: 5 },
  { poste: "Secrétaire Régional chargé de la Formation, de la Culture et du Sport", ordre: 6 },
  { poste: "Secrétaire Régional chargé des Cellules Féminines", ordre: 7 },
  { poste: "Secrétaire Régional chargé des Affaires Sociales", ordre: 8 },
  { poste: "Secrétaire Régional chargé des Affaires Sociales et Sportives", ordre: 9 },
  { poste: "Secrétaire Régional chargé de la Mobilisation et de l'Organisation", ordre: 10 },
  { poste: "Secrétaire Régional chargé de la Communication et des Relations Extérieures", ordre: 11 },
  { poste: "Commissaire aux Comptes Régional", ordre: 12 },
  { poste: "Imam Régional", ordre: 13 },
  { poste: "Secrétaire Régional chargé des Affaires Sociales et de l'Insertion Professionnelle", ordre: 14 },
  { poste: "Secrétaire Régional chargé de l'Environnement et du Sport", ordre: 15 },
  { poste: "Conseil Régional Pédagogique", ordre: 16 },
]

const POSTES_CE: Poste[] = [
  { poste: "Amir", ordre: 1 },
  { poste: "Vice-Amir", ordre: 2 },
  { poste: "Vice Amirate", ordre: 3 },
  { poste: "Secrétaire National aux Affaires Financières", ordre: 4 },
  { poste: "Secrétaire National à la Formation, à la Culture et aux Questions Idéologiques", ordre: 5 },
  { poste: "Secrétaire National Chargé de la Formation, de la Culture et du Sport", ordre: 6 },
  { poste: "Secrétaire National aux Cellules Féminines", ordre: 7 },
  { poste: "Secrétaire National aux Affaires Administratives", ordre: 8 },
  { poste: "Secrétaire National aux Affaires Sociales et Sportives", ordre: 9 },
  { poste: "Secrétaire National Chargé des Affaires Sociales", ordre: 10 },
  { poste: "Secrétaire National à la Mobilisation et à l'Organisation", ordre: 11 },
  { poste: "Secrétaire National à la Communication et aux Relations Extérieures", ordre: 12 },
  { poste: "Commissaire Central aux Comptes", ordre: 13 },
  { poste: "Administrateur", ordre: 14 },
  { poste: "Administratrice", ordre: 15 },
  { poste: "Président du Conseil Consultatif", ordre: 16 },
  { poste: "Membre du Conseil Consultatif", ordre: 17 },
  { poste: "Président du Conseil d'Administration", ordre: 18 },
  { poste: "Président du Conseil National Pédagogique", ordre: 19 },
  { poste: "Membre du Conseil National Pédagogique", ordre: 20 },
  { poste: "Secrétaire National chargé des Affaires Sociales et de l'Insertion Professionnelle", ordre: 21 },
  { poste: "Secrétaire National chargé de l'Environnement et du Sport", ordre: 22 },
]

const POSTES_PRINCIPAL: Poste[] = [
  { poste: "Président", ordre: 1 },
  { poste: "Vice-Président", ordre: 2 },
  { poste: "Vice-Présidente", ordre: 3 },
  { poste: "Secrétaire Général", ordre: 4 },
  { poste: "Secrétaire Général Adjoint", ordre: 5 },
  { poste: "Trésorier Général", ordre: 6 },
  { poste: "Trésorier Général Adjoint", ordre: 7 },
  { poste: "Délégué Culturel", ordre: 8 },
  { poste: "Délégué Culturel Adjoint", ordre: 9 },
  { poste: "Délégué Social", ordre: 10 },
  { poste: "Délégué Social Adjoint", ordre: 11 },
  { poste: "Délégué aux activités Sociales, Sportives et Environnementales", ordre: 12 },
  { poste: "Délégué aux activités Sociales, Sportives et Environnementales Adjoint", ordre: 13 },
  { poste: "Délégué à la Mobilisation et à l'Organisation", ordre: 14 },
  { poste: "Délégué à la Mobilisation et à l'Organisation Adjoint", ordre: 15 },
  { poste: "Commissaire aux Comptes 1", ordre: 16 },
  { poste: "Commissaire aux Comptes 2", ordre: 17 },
  { poste: "Imam", ordre: 18 },
  { poste: "Formateur", ordre: 19 },
  { poste: "Membre d'une Cellule Spécialisée", ordre: 20 },
]

const POSTES_CELLULE_FEMININE: Poste[] = [
  { poste: "Vice-Présidente", ordre: 1 },
  { poste: "Secrétaire Général", ordre: 2 },
  { poste: "Secrétaire Général Adjointe", ordre: 3 },
  { poste: "Trésorier Général", ordre: 4 },
  { poste: "Trésorier Général Adjointe", ordre: 5 },
  { poste: "Délégué Culturel", ordre: 6 },
  { poste: "Délégué Culturel Adjointe", ordre: 7 },
  { poste: "Délégué Social", ordre: 8 },
  { poste: "Délégué Social Adjointe", ordre: 9 },
  { poste: "Délégué aux activités Sociales, Sportives et Environnementales", ordre: 10 },
  { poste: "Délégué aux activités Sociales, Sportives et Environnementales Adjoint", ordre: 11 },
  { poste: "Délégué à la Mobilisation et à l'Organisation", ordre: 12 },
  { poste: "Délégué à la Mobilisation et à l'Organisation Adjoint", ordre: 13 },
]

export default function BureauDetailScreen() {
  const router = useRouter()
  const params = useLocalSearchParams()
  const bureauId = params.id as string

  const [bureau, setBureau] = useState<Bureau | null>(null)
  const [membres, setMembres] = useState<Membre[]>([])
  const [membresInfos, setMembresInfos] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [loadingMembres, setLoadingMembres] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  // Modal ajout membre
  const [showAddModal, setShowAddModal] = useState(false)
  const [matriculeMembre, setMatriculeMembre] = useState("")
  const [membreInfo, setMembreInfo] = useState<any>(null)
  const [selectedPoste, setSelectedPoste] = useState("")
  const [verifyingMembre, setVerifyingMembre] = useState(false)
  const [addingMembre, setAddingMembre] = useState(false)

  // Modal suppression
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [membreToDelete, setMembreToDelete] = useState<Membre | null>(null)
  const [deleting, setDeleting] = useState(false)

  // User matricule
  const [userMatricule, setUserMatricule] = useState("")

  const [postePickerVisible, setPostePickerVisible] = useState(false)

  useEffect(() => {
    loadUserData()
    loadBureauDetails()
  }, [bureauId])

  useEffect(() => {
    if (membres.length > 0) {
      loadMembresInfos()
    }
  }, [membres])

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 3000)
      return () => clearTimeout(timer)
    }
  }, [success])

  const loadUserData = async () => {
    try {
      const json = await AsyncStorage.getItem("USER_LOGGED")
      if (json) {
        const data = JSON.parse(json)
        setUserMatricule(data.infos?.matricule_gen || data.infos?.matricule || "")
      }
    } catch (err) {
      console.error("Erreur chargement user:", err)
    }
  }

  const loadBureauDetails = async () => {
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE_URL}?action=get_bureau_details&bureau_id=${bureauId}`)
      const data = await response.json()

      if (data.success) {
        setBureau(data.bureau)
        loadMembres()
      } else {
        setError(data.error || "Bureau non trouvé")
      }
    } catch (err) {
      setError("Erreur lors du chargement du bureau")
    } finally {
      setLoading(false)
    }
  }

  const loadMembres = async () => {
    setLoadingMembres(true)
    try {
      const timestamp = new Date().getTime()
      const response = await fetch(`${API_BASE_URL}?action=get_membres&bureau_id=${bureauId}&_t=${timestamp}`)
      const data = await response.json()

      if (data.success) {
        setMembres(data.membres || [])
      }
    } catch (err) {
      console.error("Erreur chargement membres:", err)
    } finally {
      setLoadingMembres(false)
      setRefreshing(false)
    }
  }

  const loadMembresInfos = async () => {
    const infos: Record<string, any> = {}

    for (const membre of membres) {
      if (!membresInfos[membre.matricule_membre]) {
        try {
          const response = await fetch(API_VERIFY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ matricule: membre.matricule_membre }),
          })
          const data = await response.json()
          if (data.success && data.membre) {
            infos[membre.matricule_membre] = data.membre
          }
        } catch {}
      }
    }

    setMembresInfos((prev) => ({ ...prev, ...infos }))
  }

  const handleMatriculeChange = (text: string) => {
    let raw = text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (raw.length > 3) raw = raw.slice(0, 3) + "-" + raw.slice(3)
    if (raw.length > 7) raw = raw.slice(0, 7) + "-" + raw.slice(7)
    if (raw.length > 10) raw = raw.slice(0, 10) + "-" + raw.slice(10, 13)
    setMatriculeMembre(raw.slice(0, 14))
  }

  const verifyMembre = async () => {
    if (matriculeMembre.length < 14) {
      setError("Matricule invalide")
      return
    }

    setVerifyingMembre(true)
    setError(null)

    try {
      const response = await fetch(API_VERIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricule: matriculeMembre }),
      })
      const data = await response.json()

      if (!data.success || data.membre?.statut_paiement !== "PAYE") {
        setError("Ce matricule n'est pas valide ou le paiement n'a pas été effectué")
        setMembreInfo(null)
      } else {
        setMembreInfo(data.membre)
      }
    } catch (err) {
      setError("Erreur lors de la vérification")
    } finally {
      setVerifyingMembre(false)
    }
  }

  const addMembre = async () => {
    if (!membreInfo || !selectedPoste) {
      setError("Veuillez vérifier le membre et sélectionner un poste")
      return
    }

    setAddingMembre(true)
    setError(null)

    try {
      const response = await fetch(`${API_BASE_URL}?action=add_membre`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bureau_id: bureauId,
          matricule_membre: matriculeMembre,
          poste: selectedPoste,
          created_by: userMatricule,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setSuccess("Membre ajouté avec succès!")
        setShowAddModal(false)
        resetAddForm()
        setRefreshKey(Math.random())
        setMembres([]) // Clear current members to force fresh load
        await loadMembres()
      } else {
        setError(data.error)
      }
    } catch (err) {
      setError("Erreur lors de l'ajout du membre")
    } finally {
      setAddingMembre(false)
    }
  }

  const resetAddForm = () => {
    setMatriculeMembre("")
    setMembreInfo(null)
    setSelectedPoste("")
    setError(null)
  }

  const confirmDelete = (membre: Membre) => {
    setMembreToDelete(membre)
    setShowDeleteModal(true)
  }

  const deleteMembre = async () => {
    if (!membreToDelete) return

    setDeleting(true)
    try {
      const response = await fetch(`${API_BASE_URL}?action=remove_membre`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membre_id: membreToDelete.id,
          removed_by: userMatricule,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setSuccess("Membre retiré avec succès!")
        setShowDeleteModal(false)
        setMembreToDelete(null)
        loadMembres()
      } else {
        setError(data.error)
      }
    } catch (err) {
      setError("Erreur lors de la suppression")
    } finally {
      setDeleting(false)
    }
  }

  const getPostes = (): Poste[] => {
    if (!bureau) return POSTES_PRINCIPAL

    // Check organe type first
    const organeType = bureau.organe.toLowerCase()

    if (organeType === "section" || organeType === "sous_comite") {
      // For section or sous_comite, use type_bureau to determine postes
      return bureau.type_bureau === "principal" ? POSTES_SECTION : POSTES_CELLULE_FEMININE
    } else if (organeType === "secretariat") {
      return POSTES_SECRETARIAT
    } else if (organeType === "ce") {
      return POSTES_CE
    }

    // Default fallback
    return bureau.type_bureau === "principal" ? POSTES_PRINCIPAL : POSTES_CELLULE_FEMININE
  }

  const getTypeBureauLabel = (type: string) => {
    return type === "principal" ? "Bureau Principal" : "Cellule Féminine"
  }

  const onRefresh = () => {
    setRefreshing(true)
    loadMembres()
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

  const exportToExcel = async () => {
    if (membres.length === 0) {
      Alert.alert("Erreur", "Aucun membre à exporter")
      return
    }

    setExporting(true)
    try {
      // Créer le contenu CSV
      let csvContent = "Poste,Matricule,Nom,Prénom,Qualité\n"

      for (const membre of membres) {
        const info = membresInfos[membre.matricule_membre]
        const nom = info?.nom || ""
        const prenom = info?.prenom || ""
        const qualite = info?.qualite_membre || ""
        csvContent += `"${membre.poste}","${membre.matricule_membre}","${nom}","${prenom}","${qualite}"\n`
      }

      const fileName = `bureau_${bureau?.libelle_organe.replace(/\s+/g, "_")}_${Date.now()}.csv`
      const filePath = `${FileSystem.documentDirectory}${fileName}`

      await FileSystem.writeAsStringAsync(filePath, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      })

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath, {
          mimeType: "text/csv",
          dialogTitle: "Exporter la liste des membres",
        })
      } else {
        Alert.alert("Succès", "Fichier CSV créé avec succès")
      }
    } catch (error) {
      console.error("Erreur export Excel:", error)
      Alert.alert("Erreur", "Impossible d'exporter le fichier")
    } finally {
      setExporting(false)
    }
  }

  const exportToPDF = async () => {
    if (membres.length === 0) {
      Alert.alert("Erreur", "Aucun membre à exporter")
      return
    }

    setExporting(true)
    try {
      // Créer le contenu HTML pour le PDF
      let tableRows = ""
      for (const membre of membres) {
        const info = membresInfos[membre.matricule_membre]
        const nom = info?.nom || ""
        const prenom = info?.prenom || ""
        const qualite = info?.qualite_membre || ""
        tableRows += `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${membre.poste}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${membre.matricule_membre}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${prenom} ${nom}</td>
            <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${qualite}</td>
          </tr>
        `
      }

      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Liste des membres du bureau</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              h1 { color: #047857; font-size: 24px; margin-bottom: 5px; }
              h2 { color: #6b7280; font-size: 16px; font-weight: normal; margin-top: 0; }
              .info { margin-bottom: 20px; color: #374151; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th { background-color: #047857; color: white; padding: 12px 10px; text-align: left; }
              tr:nth-child(even) { background-color: #f9fafb; }
              .footer { margin-top: 30px; text-align: center; color: #9ca3af; font-size: 12px; }
            </style>
          </head>
          <body>
            <h1>${bureau?.libelle_organe || "Bureau"}</h1>
            <h2>${getTypeBureauLabel(bureau?.type_bureau || "principal")} - Mandat ${bureau?.mandat_debut} - ${bureau?.mandat_fin}</h2>
            <div class="info">Nombre de membres: ${membres.length}</div>
            <table>
              <thead>
                <tr>
                  <th>Poste</th>
                  <th>Matricule</th>
                  <th>Nom complet</th>
                  <th>Qualité</th>
                </tr>
              </thead>
              <tbody>
                ${tableRows}
              </tbody>
            </table>
            <div class="footer">Document généré le ${new Date().toLocaleDateString("fr-FR")}</div>
          </body>
        </html>
      `

      const { uri } = await Print.printToFileAsync({
        html: htmlContent,
        base64: false,
      })

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "Exporter la liste des membres en PDF",
        })
      } else {
        Alert.alert("Succès", "Fichier PDF créé avec succès")
      }
    } catch (error) {
      console.error("Erreur export PDF:", error)
      Alert.alert("Erreur", "Impossible d'exporter le fichier PDF")
    } finally {
      setExporting(false)
    }
  }

  const showExportOptions = () => {
    Alert.alert("Exporter la liste", "Choisissez le format d'export", [
      { text: "Annuler", style: "cancel" },
      { text: "Excel (CSV)", onPress: exportToExcel },
      { text: "PDF", onPress: exportToPDF },
    ])
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    )
  }

  if (!bureau) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={48} color="#dc2626" />
        <Text style={styles.errorTitle}>Bureau non trouvé</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Retour à la liste</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.headerBackButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {bureau.libelle_organe}
            </Text>
            <View style={styles.headerBadgeRow}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{getTypeBureauLabel(bureau.type_bureau)}</Text>
              </View>
              <Text style={styles.headerSubtext}>
                Mandat: {bureau.mandat_debut} - {bureau.mandat_fin}
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.addButton} onPress={() => setShowAddModal(true)}>
            <Ionicons name="person-add" size={20} color="#059669" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} />}
      >
        {/* Success Alert */}
        {success && (
          <View style={styles.successAlert}>
            <Ionicons name="checkmark-circle" size={20} color="#059669" />
            <Text style={styles.successText}>{success}</Text>
          </View>
        )}

        {/* Error Alert */}
        {error && (
          <View style={styles.errorAlert}>
            <Ionicons name="alert-circle" size={20} color="#dc2626" />
            <Text style={styles.errorAlertText}>{error}</Text>
          </View>
        )}

        {/* Bureau Info Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="business" size={20} color="#059669" />
              <Text style={styles.cardTitle}>Informations du bureau</Text>
            </View>
          </View>
          <View style={styles.cardContent}>
            <View style={styles.infoRow}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Type d'organe</Text>
                <Text style={styles.infoValue}>{bureau.organe.replace("_", " ")}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Type de bureau</Text>
                <Text style={styles.infoValue}>{getTypeBureauLabel(bureau.type_bureau)}</Text>
              </View>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Mandat</Text>
              <Text style={styles.infoValue}>
                {bureau.mandat_debut} - {bureau.mandat_fin}
              </Text>
            </View>
          </View>
        </View>

        {/* Membres Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="people" size={20} color="#059669" />
              <Text style={styles.cardTitle}>Membres du bureau ({membres.length})</Text>
            </View>
            <View style={styles.cardHeaderRight}>
              {membres.length > 0 && (
                <TouchableOpacity style={styles.exportButton} onPress={showExportOptions} disabled={exporting}>
                  {exporting ? (
                    <ActivityIndicator size="small" color="#059669" />
                  ) : (
                    <Ionicons name="download-outline" size={20} color="#059669" />
                  )}
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.refreshButton} onPress={loadMembres} disabled={loadingMembres}>
                <Ionicons
                  name="refresh"
                  size={18}
                  color="#059669"
                  style={loadingMembres ? styles.spinning : undefined}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.cardContent}>
            {loadingMembres ? (
              <View style={styles.loadingMembres}>
                <ActivityIndicator size="small" color="#059669" />
              </View>
            ) : membres.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={48} color="#9ca3af" />
                <Text style={styles.emptyText}>Aucun membre dans ce bureau</Text>
                <TouchableOpacity style={styles.addMemberButton} onPress={() => setShowAddModal(true)}>
                  <Text style={styles.addMemberButtonText}>Ajouter un membre</Text>
                </TouchableOpacity>
              </View>
            ) : (
              membres.map((membre) => {
                const info = membresInfos[membre.matricule_membre]
                return (
                  <View key={`${membre.id}-${refreshKey}`} style={styles.membreItem}>
                    <Image
                      source={{
                        uri: info?.photo_membre || "https://via.placeholder.com/48",
                      }}
                      style={styles.membreAvatar}
                    />
                    <View style={styles.membreInfo}>
                      <Text style={styles.membreName}>
                        {info ? `${info.prenom} ${info.nom}` : membre.matricule_membre}
                      </Text>
                      <Text style={styles.membrePoste}>{membre.poste}</Text>
                      {info && (
                        <Text style={styles.membreQualite}>
                          {info.qualite_membre} - {membre.matricule_membre}
                        </Text>
                      )}
                    </View>
                    <TouchableOpacity style={styles.deleteButton} onPress={() => confirmDelete(membre)}>
                      <Ionicons name="trash-outline" size={20} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                )
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modal Ajout Membre */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="person-add" size={24} color="#059669" />
                <Text style={styles.modalTitle}>Ajouter un membre</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setShowAddModal(false)
                  resetAddForm()
                }}
              >
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {error && (
                <View style={styles.errorAlert}>
                  <Ionicons name="alert-circle" size={16} color="#dc2626" />
                  <Text style={styles.errorAlertText}>{error}</Text>
                </View>
              )}

              {/* Matricule Input */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Matricule du membre</Text>
                <View style={styles.matriculeRow}>
                  <TextInput
                    style={styles.matriculeInput}
                    placeholder="XXX-XXX-XX-XXX"
                    value={matriculeMembre}
                    onChangeText={handleMatriculeChange}
                    maxLength={14}
                    autoCapitalize="characters"
                    editable={!verifyingMembre}
                  />
                  <TouchableOpacity
                    style={[
                      styles.verifyButton,
                      (matriculeMembre.length < 14 || verifyingMembre) && styles.verifyButtonDisabled,
                    ]}
                    onPress={verifyMembre}
                    disabled={matriculeMembre.length < 14 || verifyingMembre}
                  >
                    {verifyingMembre ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.verifyButtonText}>Vérifier</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Membre Info */}
              {membreInfo && (
                <View style={styles.membreInfoCard}>
                  <Image
                    source={{
                      uri: membreInfo.photo_membre || "https://via.placeholder.com/48",
                    }}
                    style={styles.membreInfoAvatar}
                  />
                  <View style={styles.membreInfoDetails}>
                    <Text style={styles.membreInfoName}>
                      {membreInfo.prenom} {membreInfo.nom}
                    </Text>
                    <Text style={styles.membreInfoQualite}>
                      {membreInfo.qualite_membre} - {membreInfo.region}
                    </Text>
                  </View>
                  <Ionicons name="checkmark-circle" size={24} color="#059669" />
                </View>
              )}

              {/* Poste Selection - Replace Picker with TouchableOpacity */}
              {membreInfo && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Poste *</Text>
                  <TouchableOpacity style={styles.selectButton} onPress={() => setPostePickerVisible(true)}>
                    <Text style={selectedPoste ? styles.selectButtonTextSelected : styles.selectButtonText}>
                      {selectedPoste || "Sélectionner un poste"}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#6B7280" />
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalButton}
                onPress={() => {
                  setShowAddModal(false)
                  resetAddForm()
                }}
              >
                <Text style={styles.cancelModalButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.submitModalButton,
                  (!membreInfo || !selectedPoste || addingMembre) && styles.submitModalButtonDisabled,
                ]}
                onPress={addMembre}
                disabled={!membreInfo || !selectedPoste || addingMembre}
              >
                {addingMembre ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="person-add" size={18} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.submitModalButtonText}>Ajouter le membre</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <PickerModal
        visible={postePickerVisible}
        onClose={() => setPostePickerVisible(false)}
        title="Sélectionner un poste"
        data={getPostes()}
        keyExtractor={(item) => `${item.poste}-${item.ordre}`}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.pickerItem, selectedPoste === item.poste && styles.pickerItemSelected]}
            onPress={() => {
              setSelectedPoste(item.poste)
              setPostePickerVisible(false)
            }}
          >
            <Text style={[styles.pickerItemText, selectedPoste === item.poste && styles.pickerItemTextSelected]}>
              {item.poste}
            </Text>
            {selectedPoste === item.poste && <Ionicons name="checkmark" size={20} color="#059669" />}
          </TouchableOpacity>
        )}
      />

      {/* Modal Suppression */}
      <Modal visible={showDeleteModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModalContent}>
            <Text style={styles.deleteModalTitle}>Confirmer la suppression</Text>
            <Text style={styles.deleteModalText}>Êtes-vous sûr de vouloir retirer ce membre du bureau ?</Text>

            {membreToDelete && (
              <View style={styles.deleteMembreInfo}>
                <Text style={styles.deleteMembrePoste}>{membreToDelete.poste}</Text>
                <Text style={styles.deleteMembreMatricule}>{membreToDelete.matricule_membre}</Text>
              </View>
            )}

            <View style={styles.deleteModalFooter}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setShowDeleteModal(false)}>
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteConfirmButton, deleting && styles.deleteConfirmButtonDisabled]}
                onPress={deleteMembre}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.deleteConfirmButtonText}>Supprimer</Text>
                )}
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
    backgroundColor: "#f9fafb",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#6b7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f9fafb",
    padding: 20,
  },
  errorTitle: {
    marginTop: 16,
    fontSize: 20,
    fontWeight: "600",
    color: "#1f2937",
  },
  backButton: {
    marginTop: 16,
    backgroundColor: "#059669",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  header: {
    backgroundColor: "#047857",
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerBackButton: {
    padding: 8,
    marginRight: 8,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  headerBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    backgroundColor: "#059669",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "500",
  },
  headerSubtext: {
    color: "#a7f3d0",
    fontSize: 12,
  },
  addButton: {
    backgroundColor: "#fff",
    padding: 10,
    borderRadius: 20,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  successAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#d1fae5",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  successText: {
    color: "#047857",
    flex: 1,
  },
  errorAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fee2e2",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  errorAlertText: {
    color: "#dc2626",
    flex: 1,
    fontSize: 14,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1f2937",
    marginLeft: 8,
  },
  cardContent: {
    padding: 16,
  },
  infoRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 12,
  },
  infoItem: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "500",
    color: "#1f2937",
    textTransform: "capitalize",
  },
  refreshButton: {
    padding: 8,
  },
  spinning: {
    opacity: 0.5,
  },
  loadingMembres: {
    paddingVertical: 32,
    alignItems: "center",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyText: {
    marginTop: 12,
    color: "#6b7280",
    fontSize: 14,
  },
  addMemberButton: {
    marginTop: 16,
    backgroundColor: "#059669",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addMemberButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  membreItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#f9fafb",
    marginBottom: 8,
  },
  membreAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#e5e7eb",
  },
  membreInfo: {
    flex: 1,
    marginLeft: 12,
  },
  membreName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1f2937",
  },
  membrePoste: {
    fontSize: 13,
    fontWeight: "500",
    color: "#059669",
    marginTop: 2,
  },
  membreQualite: {
    fontSize: 11,
    color: "#6b7280",
    marginTop: 2,
  },
  deleteButton: {
    padding: 8,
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
    borderBottomColor: "#f3f4f6",
  },
  modalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
  },
  modalBody: {
    padding: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#374151",
    marginBottom: 8,
  },
  matriculeRow: {
    flexDirection: "row",
    gap: 8,
  },
  matriculeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  verifyButton: {
    backgroundColor: "#059669",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 80,
  },
  verifyButtonDisabled: {
    backgroundColor: "#9ca3af",
  },
  verifyButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  membreInfoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#d1fae5",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  membreInfoAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#a7f3d0",
  },
  membreInfoDetails: {
    flex: 1,
    marginLeft: 12,
  },
  membreInfoName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#047857",
  },
  membreInfoQualite: {
    fontSize: 13,
    color: "#059669",
    marginTop: 2,
  },
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  pickerModal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F2937",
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
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  pickerItemSelected: {
    backgroundColor: "#ECFDF5",
  },
  pickerItemText: {
    fontSize: 15,
    color: "#374151",
    flex: 1,
  },
  pickerItemTextSelected: {
    color: "#059669",
    fontWeight: "600",
  },
  selectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  selectButtonText: {
    fontSize: 15,
    color: "#9CA3AF",
  },
  selectButtonTextSelected: {
    fontSize: 15,
    color: "#1F2937",
  },
  deleteModalContent: {
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginTop: "auto",
    marginBottom: "auto",
    borderRadius: 16,
    padding: 20,
  },
  deleteModalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 8,
  },
  deleteModalText: {
    fontSize: 14,
    color: "#6b7280",
    marginBottom: 16,
  },
  deleteMembreInfo: {
    backgroundColor: "#f3f4f6",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  deleteMembrePoste: {
    fontSize: 15,
    fontWeight: "500",
    color: "#1f2937",
  },
  deleteMembreMatricule: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 4,
  },
  deleteModalFooter: {
    flexDirection: "row",
    gap: 12,
  },
  deleteConfirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#dc2626",
    alignItems: "center",
  },
  deleteConfirmButtonDisabled: {
    backgroundColor: "#f87171",
  },
  deleteConfirmButtonText: {
    color: "#fff",
    fontWeight: "600",
  },
  cardHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  exportButton: {
    padding: 8,
    backgroundColor: "#ecfdf5",
    borderRadius: 8,
  },
  modalFooter: {
    flexDirection: "row",
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    gap: 12,
  },
  cancelModalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelModalButtonText: {
    color: "#374151",
    fontSize: 16,
    fontWeight: "600",
  },
  submitModalButton: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#059669",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  submitModalButtonDisabled: {
    backgroundColor: "#9ca3af",
  },
  submitModalButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
})
