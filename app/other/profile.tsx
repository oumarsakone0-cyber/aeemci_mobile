"use client"

import { uploadToCloudinary } from "@/lib/cloudinary"
import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useFocusEffect } from "@react-navigation/native"
import { Image } from "expo-image"
import * as ImagePicker from "expo-image-picker"
import { useRouter } from "expo-router"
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
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"

const { width } = Dimensions.get("window")

const API_MEMBER_URL = "https://sogetrag.com/api/update_payment_status.php"
const API_PROFILE_URL = "https://sogetrag.com/api/profile-api.php"

interface UserProfile {
  id_membre: number
  prenom: string
  nom: string
  matricule_gen: string
  date_naiss: string
  lieu_naiss: string
  sexe: string
  contact: string
  email: string
  region: string
  section: string
  secretariat_debut: string
  souscomite_debut: string
  annee_debut: string
  qualite_membre: string
  type_membre: string
  photo_membre: string
  je_suis: string
  statut_paiement: string
}

interface PosteOccupe {
  id: number
  bureau_id: number
  poste: string
  libelle_organe: string
  organe: string
  type_bureau: string
  mandat_debut: string
  mandat_fin: string
  statut: string
}

export default function ProfileScreen() {
  const router = useRouter()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [postes, setPostes] = useState<PosteOccupe[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  // Edit modals
  const [showEditPhotoModal, setShowEditPhotoModal] = useState(false)
  const [showEditPhoneModal, setShowEditPhoneModal] = useState(false)
  const [newPhone, setNewPhone] = useState("")
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  // Success/Error messages
  const [success, setSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Rechargement automatique à chaque focus sur la page
  useFocusEffect(
    useCallback(() => {
      setRefreshKey((prev) => prev + 1)
    }, []),
  )

  useEffect(() => {
    loadProfileData()
  }, [refreshKey])

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 3000)
      return () => clearTimeout(timer)
    }
  }, [success])

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [error])

  const loadProfileData = async () => {
    setLoading(true)
    try {
      // Récupérer le matricule depuis AsyncStorage
      const json = await AsyncStorage.getItem("USER_LOGGED")
      if (!json) {
        router.replace("/login")
        return
      }

      const data = JSON.parse(json)
      const matricule = data.infos?.matricule_gen || data.infos?.matricule

      if (!matricule) {
        setError("Matricule non trouvé")
        setLoading(false)
        return
      }

      // Charger les infos du membre via l'API
      const memberResponse = await fetch(API_MEMBER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matricule }),
      })
      const memberData = await memberResponse.json()

      if (memberData.success && memberData.membre) {
        setUser(memberData.membre)
        setNewPhone(memberData.membre.contact || "")

        // Charger les postes occupés
        await loadPostes(matricule)
      } else {
        setError("Impossible de charger le profil")
      }
    } catch (err) {
      console.error("Erreur chargement profil:", err)
      setError("Erreur lors du chargement du profil")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const loadPostes = async (matricule: string) => {
    try {
      const response = await fetch(`${API_PROFILE_URL}?action=get_postes&matricule=${matricule}`)
      const text = await response.text()
      console.log("[v0] Réponse API postes:", text.substring(0, 200))

      if (text.trim().startsWith("<")) {
        console.error("[v0] L'API a retourné du HTML au lieu de JSON")
        setPostes([])
        return
      }

      const data = JSON.parse(text)

      if (data.success) {
        setPostes(data.postes || [])
      }
    } catch (err) {
      console.error("Erreur chargement postes:", err)
      setPostes([])
    }
  }

  const onRefresh = () => {
    setRefreshing(true)
    setRefreshKey((prev) => prev + 1)
  }

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()

    if (!permissionResult.granted) {
      Alert.alert("Permission refusée", "Vous devez autoriser l'accès à la galerie pour changer votre photo.")
      return
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    })

    if (!result.canceled && result.assets[0]) {
      uploadPhoto(result.assets[0].uri)
    }
  }

  const takePhoto = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync()

    if (!permissionResult.granted) {
      Alert.alert("Permission refusée", "Vous devez autoriser l'accès à la caméra pour prendre une photo.")
      return
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    })

    if (!result.canceled && result.assets[0]) {
      uploadPhoto(result.assets[0].uri)
    }
  }

  const uploadPhoto = async (uri: string) => {
    if (!user) return

    setUploading(true)
    setShowEditPhotoModal(false)

    try {
      const cloudinaryUrl = await uploadToCloudinary(uri, "image")

      if (!cloudinaryUrl) {
        setError("Erreur lors de l'upload de la photo vers Cloudinary")
        setUploading(false)
        return
      }

      const response = await fetch(API_PROFILE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_photo",
          matricule: user.matricule_gen,
          photo_url: cloudinaryUrl,
        }),
      })

      const text = await response.text()
      if (text.trim().startsWith("<")) {
        console.error("[v0] L'API a retourné du HTML au lieu de JSON")
        console.error("[v0] Réponse du serveur:", text.substring(0, 500))
        setError(`Erreur serveur lors de la mise à jour de la photo. Vérifiez que l'API profile-api.php existe et gère l'action 'update_photo'`)
        setUploading(false)
        return
      }

      const data = JSON.parse(text)

      if (data.success) {
        // Mettre à jour le AsyncStorage avec la nouvelle photo
        const userDataJson = await AsyncStorage.getItem("USER_LOGGED")
        if (userDataJson) {
          const userData = JSON.parse(userDataJson)
          if (userData.infos) {
            userData.infos.photo_membre = cloudinaryUrl
            await AsyncStorage.setItem("USER_LOGGED", JSON.stringify(userData))
          }
        }

        setSuccess("Photo mise à jour avec succès!")
        setRefreshKey((prev) => prev + 1)
      } else {
        setError(data.error || "Erreur lors de la mise à jour de la photo")
      }
    } catch (err) {
      console.error("Erreur upload photo:", err)
      setError("Erreur lors de l'upload de la photo")
    } finally {
      setUploading(false)
    }
  }

  const savePhone = async () => {
    if (!user) return

    if (!newPhone.trim()) {
      setError("Le numéro de téléphone ne peut pas être vide")
      return
    }

    setSaving(true)

    try {
      const response = await fetch(API_PROFILE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_phone",
          matricule: user.matricule_gen,
          contact: newPhone.trim(),
        }),
      })

      const data = await response.json()

      if (data.success) {
        setSuccess("Numéro de téléphone mis à jour avec succès!")
        setShowEditPhoneModal(false)
        setRefreshKey((prev) => prev + 1)
      } else {
        setError(data.error || "Erreur lors de la mise à jour")
      }
    } catch (err) {
      console.error("Erreur mise à jour téléphone:", err)
      setError("Erreur lors de la mise à jour du numéro")
    } finally {
      setSaving(false)
    }
  }

  const getRoleLabel = (jeSuis: string) => {
    switch (jeSuis) {
      case "CE_CE":
        return "Comité Exécutif"
      case "SR_SR":
      case "SR":
        return "Secrétariat Régional"
      default:
        return "Membre"
    }
  }

  const getTypeBureauLabel = (type: string) => {
    return type === "principal" ? "Bureau Principal" : "Cellule Féminine"
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0A7C58" />
        <Text style={styles.loadingText}>Chargement du profil...</Text>
      </View>
    )
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="person-circle-outline" size={80} color="#ccc" />
        <Text style={styles.errorText}>Profil non disponible</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => router.back()}>
          <Text style={styles.retryButtonText}>Retour</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#0A7C58" />
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#0A7C58"]} />}
      >
        {/* Header avec photo de profil */}
        <View style={styles.headerContainer}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Mon Profil</Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Photo de profil */}
          <View style={styles.profilePhotoContainer}>
            <View style={styles.photoWrapper}>
              <Image
                source={{
                  uri: user.photo_membre?.startsWith("http")
                    ? user.photo_membre
                    : "https://randomuser.me/api/portraits/men/32.jpg",
                }}
                style={styles.profilePhoto}
                contentFit="cover"
              />
              {uploading && (
                <View style={styles.uploadingOverlay}>
                  <ActivityIndicator size="large" color="#fff" />
                </View>
              )}
              <TouchableOpacity
                style={styles.editPhotoButton}
                onPress={() => setShowEditPhotoModal(true)}
                disabled={uploading}
              >
                <Ionicons name="camera" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
            <Text style={styles.profileName}>
              {user.prenom} {user.nom}
            </Text>
            <View style={styles.badge}>
              <Ionicons name="shield-checkmark" size={14} color="#059669" />
              <Text style={styles.badgeText}>{getRoleLabel(user.je_suis)}</Text>
            </View>
            <Text style={styles.matricule}>{user.matricule_gen}</Text>
          </View>
        </View>

        <View style={styles.content}>
          {/* Messages de succès/erreur */}
          {success && (
            <View style={styles.successAlert}>
              <Ionicons name="checkmark-circle" size={20} color="#059669" />
              <Text style={styles.successText}>{success}</Text>
            </View>
          )}

          {error && (
            <View style={styles.errorAlert}>
              <Ionicons name="alert-circle" size={20} color="#dc2626" />
              <Text style={styles.errorAlertText}>{error}</Text>
            </View>
          )}

          {/* Informations personnelles */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="person" size={20} color="#0A7C58" />
              <Text style={styles.cardTitle}>Informations personnelles</Text>
            </View>

            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Date de naissance</Text>
                <Text style={styles.infoValue}>{user.date_naiss || "-"}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Lieu de naissance</Text>
                <Text style={styles.infoValue}>{user.lieu_naiss || "-"}</Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Sexe</Text>
                <Text style={styles.infoValue}>
                  {user.sexe === "M" ? "Masculin" : user.sexe === "F" ? "Féminin" : "-"}
                </Text>
              </View>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Qualité</Text>
                <Text style={styles.infoValue}>{user.qualite_membre || "-"}</Text>
              </View>
            </View>
          </View>

          {/* Contact */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="call" size={20} color="#0A7C58" />
              <Text style={styles.cardTitle}>Contact</Text>
            </View>

            <TouchableOpacity style={styles.editableRow} onPress={() => setShowEditPhoneModal(true)}>
              <View style={styles.editableContent}>
                <Text style={styles.infoLabel}>Téléphone</Text>
                <Text style={styles.infoValue}>{user.contact || "Non renseigné"}</Text>
              </View>
              <View style={styles.editIcon}>
                <Ionicons name="pencil" size={18} color="#0A7C58" />
              </View>
            </TouchableOpacity>

            <View style={styles.infoRow}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user.email || "Non renseigné"}</Text>
              </View>
            </View>
          </View>

          {/* Militantisme */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="flag" size={20} color="#0A7C58" />
              <Text style={styles.cardTitle}>Militantisme</Text>
            </View>

            <View style={styles.infoGrid}>
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Année d'adhésion</Text>
                <Text style={styles.infoValue}>{user.annee_debut || "-"}</Text>
              </View>

              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Secrétariat de début</Text>
                <Text style={styles.infoValue}>{user.secretariat_debut || "-"}</Text>
              </View>

              {user.souscomite_debut && (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Sous-comité de début</Text>
                  <Text style={styles.infoValue}>{user.souscomite_debut}</Text>
                </View>
              )}

              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Secrétariat actuel</Text>
                <Text style={styles.infoValue}>{user.region || "-"}</Text>
              </View>

              {user.souscomite_debut && (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Sous-comité actuel</Text>
                  <Text style={styles.infoValue}>{user.souscomite_debut || "-"}</Text>
                </View>
              )}

              {user.section && (
                <View style={styles.infoItem}>
                  <Text style={styles.infoLabel}>Section actuelle</Text>
                  <Text style={styles.infoValue}>{user.section}</Text>
                </View>
              )}

              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Type de membre</Text>
                <Text style={styles.infoValue}>{user.type_membre || "-"}</Text>
              </View>
            </View>
          </View>

          {/* Postes occupés */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="briefcase" size={20} color="#0A7C58" />
              <Text style={styles.cardTitle}>Postes occupés</Text>
              <View style={styles.posteBadge}>
                <Text style={styles.posteBadgeText}>{postes.length}</Text>
              </View>
            </View>

            {postes.length === 0 ? (
              <View style={styles.emptyPostes}>
                <Ionicons name="business-outline" size={48} color="#9CA3AF" />
                <Text style={styles.emptyPostesText}>Aucun poste occupé</Text>
              </View>
            ) : (
              postes.map((poste, index) => (
                <View key={poste.id} style={[styles.posteItem, index < postes.length - 1 && styles.posteItemBorder]}>
                  <View style={styles.posteIconContainer}>
                    <Ionicons
                      name={poste.statut === "actif" ? "checkmark-circle" : "time"}
                      size={24}
                      color={poste.statut === "actif" ? "#059669" : "#F59E0B"}
                    />
                  </View>
                  <View style={styles.posteContent}>
                    <Text style={styles.posteTitle}>{poste.poste}</Text>
                    <Text style={styles.posteOrgane}>{poste.libelle_organe}</Text>
                    <View style={styles.posteMetaRow}>
                      <View style={styles.posteTypeBadge}>
                        <Text style={styles.posteTypeBadgeText}>{getTypeBureauLabel(poste.type_bureau)}</Text>
                      </View>
                      <Text style={styles.posteMandat}>
                        {poste.mandat_debut} - {poste.mandat_fin}
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.posteStatusBadge,
                      poste.statut === "actif" ? styles.posteStatusActive : styles.posteStatusInactive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.posteStatusText,
                        poste.statut === "actif" ? styles.posteStatusTextActive : styles.posteStatusTextInactive,
                      ]}
                    >
                      {poste.statut === "actif" ? "Actif" : "Terminé"}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Statut paiement */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="card" size={20} color="#0A7C58" />
              <Text style={styles.cardTitle}>Statut adhésion</Text>
            </View>

            <View style={styles.paymentStatus}>
              <View
                style={[
                  styles.paymentBadge,
                  user.statut_paiement === "PAYE" ? styles.paymentPaid : styles.paymentPending,
                ]}
              >
                <Ionicons
                  name={user.statut_paiement === "PAYE" ? "checkmark-circle" : "time"}
                  size={24}
                  color={user.statut_paiement === "PAYE" ? "#059669" : "#F59E0B"}
                />
                <Text
                  style={[
                    styles.paymentText,
                    user.statut_paiement === "PAYE" ? styles.paymentTextPaid : styles.paymentTextPending,
                  ]}
                >
                  {user.statut_paiement === "PAYE" ? "Adhésion payée" : "Paiement en attente"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Modal modification photo */}
      <Modal visible={showEditPhotoModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier la photo</Text>
              <TouchableOpacity onPress={() => setShowEditPhotoModal(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            <View style={styles.photoOptions}>
              <TouchableOpacity style={styles.photoOption} onPress={takePhoto}>
                <View style={styles.photoOptionIcon}>
                  <Ionicons name="camera" size={32} color="#0A7C58" />
                </View>
                <Text style={styles.photoOptionText}>Prendre une photo</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.photoOption} onPress={pickImage}>
                <View style={styles.photoOptionIcon}>
                  <Ionicons name="images" size={32} color="#0A7C58" />
                </View>
                <Text style={styles.photoOptionText}>Choisir dans la galerie</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.modalCancelButton} onPress={() => setShowEditPhotoModal(false)}>
              <Text style={styles.modalCancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal modification téléphone */}
      <Modal visible={showEditPhoneModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier le téléphone</Text>
              <TouchableOpacity onPress={() => setShowEditPhoneModal(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Numéro de téléphone</Text>
              <TextInput
                style={styles.input}
                value={newPhone}
                onChangeText={setNewPhone}
                placeholder="Ex: 05 XX XX XX XX"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowEditPhoneModal(false)}>
                <Text style={styles.modalCancelBtnText}>Annuler</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSaveBtn, saving && styles.modalSaveBtnDisabled]}
                onPress={savePhone}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSaveBtnText}>Enregistrer</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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

  // Header
  headerContainer: {
    backgroundColor: "#0A7C58",
    paddingBottom: 32,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
  },

  // Profile photo
  profilePhotoContainer: {
    alignItems: "center",
    paddingTop: 8,
  },

  photoWrapper: {
    position: "relative",
  },

  profilePhoto: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: "#fff",
  },

  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 60,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },

  editPhotoButton: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#0A7C58",
    borderWidth: 3,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },

  profileName: {
    fontSize: 24,
    fontWeight: "700",
    color: "#fff",
    marginTop: 12,
    textAlign: "center",
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: 8,
    gap: 6,
  },

  badgeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#059669",
  },

  matricule: {
    marginTop: 8,
    fontSize: 14,
    color: "#D1FAE5",
  },

  // Content
  content: {
    padding: 20,
    marginTop: -16,
  },

  // Success/Error alerts
  successAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D1FAE5",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },

  successText: {
    flex: 1,
    color: "#059669",
    fontSize: 14,
    fontWeight: "500",
  },

  errorAlert: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },

  errorAlertText: {
    flex: 1,
    color: "#dc2626",
    fontSize: 14,
    fontWeight: "500",
  },

  // Cards
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 10,
  },

  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },

  // Info grid
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -8,
  },

  infoItem: {
    width: "50%",
    paddingHorizontal: 8,
    marginBottom: 16,
  },

  infoRow: {
    marginBottom: 8,
  },

  infoLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  infoValue: {
    fontSize: 15,
    color: "#111827",
    fontWeight: "500",
  },

  // Editable row
  editableRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },

  editableContent: {
    flex: 1,
  },

  editIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#D1FAE5",
    alignItems: "center",
    justifyContent: "center",
  },

  // Postes
  posteBadge: {
    backgroundColor: "#0A7C58",
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  posteBadgeText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },

  emptyPostes: {
    alignItems: "center",
    paddingVertical: 32,
  },

  emptyPostesText: {
    marginTop: 12,
    fontSize: 14,
    color: "#9CA3AF",
  },

  posteItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 16,
  },

  posteItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },

  posteIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  posteContent: {
    flex: 1,
  },

  posteTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },

  posteOrgane: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 8,
  },

  posteMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  posteTypeBadge: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },

  posteTypeBadgeText: {
    fontSize: 11,
    color: "#3B82F6",
    fontWeight: "600",
  },

  posteMandat: {
    fontSize: 12,
    color: "#9CA3AF",
  },

  posteStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },

  posteStatusActive: {
    backgroundColor: "#D1FAE5",
  },

  posteStatusInactive: {
    backgroundColor: "#FEF3C7",
  },

  posteStatusText: {
    fontSize: 12,
    fontWeight: "600",
  },

  posteStatusTextActive: {
    color: "#059669",
  },

  posteStatusTextInactive: {
    color: "#D97706",
  },

  // Payment status
  paymentStatus: {
    alignItems: "center",
  },

  paymentBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 10,
  },

  paymentPaid: {
    backgroundColor: "#D1FAE5",
  },

  paymentPending: {
    backgroundColor: "#FEF3C7",
  },

  paymentText: {
    fontSize: 16,
    fontWeight: "600",
  },

  paymentTextPaid: {
    color: "#059669",
  },

  paymentTextPending: {
    color: "#D97706",
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },

  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },

  // Photo options
  photoOptions: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 20,
  },

  photoOption: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    padding: 24,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },

  photoOptionIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#D1FAE5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  photoOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    textAlign: "center",
  },

  modalCancelButton: {
    alignItems: "center",
    paddingVertical: 16,
  },

  modalCancelText: {
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "500",
  },

  // Input
  inputContainer: {
    marginBottom: 24,
  },

  inputLabel: {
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
    paddingVertical: 14,
    fontSize: 16,
    color: "#111827",
  },

  // Modal buttons
  modalButtons: {
    flexDirection: "row",
    gap: 12,
  },

  modalCancelBtn: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },

  modalCancelBtnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },

  modalSaveBtn: {
    flex: 1,
    backgroundColor: "#0A7C58",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },

  modalSaveBtnDisabled: {
    backgroundColor: "#9CA3AF",
  },

  modalSaveBtnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
})
