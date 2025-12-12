"use client"

import { Ionicons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as DocumentPicker from "expo-document-picker"
import { useCallback, useEffect, useState } from "react"
import {
    ActivityIndicator,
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
const API_BASE_URL = "https://sogetrag.com/api"
const DOCUMENTS_API_URL = `${API_BASE_URL}/documents-officiels-api.php`

// Types
interface DocumentOfficiel {
  id: number
  titre: string
  fichier_url: string
  fichier_nom: string
  fichier_taille: number
  matricule_createur: string
  nom_createur: string
  prenom_createur: string
  created_at: string
}

interface Notification {
  id: string
  type: "success" | "error" | "info"
  message: string
}

interface UserInfo {
  matricule: string
  nom: string
  prenom: string
}

type ViewMode = "grid" | "list"

// Simulated cloudinary upload
const uploadToCloudinary = async (uri: string, type: string): Promise<string | null> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(`https://res.cloudinary.com/demo/raw/upload/v${Date.now()}/document_${Date.now()}.pdf`)
    }, 2000)
  })
}

export default function DocumentsOfficielsScreen() {
  const insets = useSafeAreaInsets()

  // State
  const [documents, setDocuments] = useState<DocumentOfficiel[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [userInfo, setUserInfo] = useState<UserInfo>({ matricule: "", nom: "", prenom: "" })
  const [viewMode, setViewMode] = useState<ViewMode>("grid")

  // Modal states
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)

  // Form states
  const [titre, setTitre] = useState("")
  const [selectedFile, setSelectedFile] = useState<{ name: string; uri: string; size: number } | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Selected document for detail/delete
  const [selectedDocument, setSelectedDocument] = useState<DocumentOfficiel | null>(null)

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([])

  // Animation
  const fadeAnim = useState(new Animated.Value(0))[0]

  // Get user info from AsyncStorage
  useEffect(() => {
    const getUserInfo = async () => {
      try {
        const userLogged = await AsyncStorage.getItem("USER_LOGGED")
        if (userLogged) {
          const parsed = JSON.parse(userLogged)
          setUserInfo({
            matricule: parsed.infos?.matricule_gen || parsed.infos?.matricule || "",
            nom: parsed.infos?.nom || "",
            prenom: parsed.infos?.prenom || "",
          })
        }
      } catch (error) {
        console.error("Erreur récupération user info:", error)
      }
    }
    getUserInfo()
  }, [])

  // Load data
  useEffect(() => {
    loadDocuments()
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start()
  }, [])

  const loadDocuments = async () => {
    setLoading(true)
    try {
      const response = await fetch(`${DOCUMENTS_API_URL}?action=list&t=${Date.now()}`)
      const data = await response.json()
      if (Array.isArray(data)) {
        setDocuments(data)
      }
    } catch (error) {
      console.error("Erreur fetch documents:", error)
      showNotification("error", "Erreur lors du chargement des documents")
    }
    setLoading(false)
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await loadDocuments()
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

  // Submit document
  const handleSubmitDocument = async () => {
    if (!titre.trim()) {
      showNotification("error", "Veuillez entrer un titre pour le document")
      return
    }

    if (!selectedFile) {
      showNotification("error", "Veuillez sélectionner un fichier PDF")
      return
    }

    setSubmitting(true)

    try {
      setUploadingFile(true)
      const fileUrl = await uploadToCloudinary(selectedFile.uri, "raw")
      setUploadingFile(false)

      if (!fileUrl) {
        showNotification("error", "Échec de l'upload du fichier")
        setSubmitting(false)
        return
      }

      const documentData = {
        titre: titre.trim(),
        fichier_url: fileUrl,
        fichier_nom: selectedFile.name,
        fichier_taille: selectedFile.size,
        matricule_createur: userInfo.matricule,
        nom_createur: userInfo.nom,
        prenom_createur: userInfo.prenom,
      }

      const response = await fetch(`${DOCUMENTS_API_URL}?action=create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(documentData),
      })

      const result = await response.json()

      if (result.error) {
        showNotification("error", result.error)
      } else {
        showNotification("success", "Document officiel ajouté avec succès")

        const newDocument: DocumentOfficiel = {
          id: result.id || Date.now(),
          titre: titre.trim(),
          fichier_url: fileUrl,
          fichier_nom: selectedFile.name,
          fichier_taille: selectedFile.size,
          matricule_createur: userInfo.matricule,
          nom_createur: userInfo.nom,
          prenom_createur: userInfo.prenom,
          created_at: new Date().toISOString(),
        }

        setDocuments((prevDocs) => [newDocument, ...prevDocs])

        resetForm()
        setAddModalVisible(false)
      }
    } catch (error) {
      console.error("Erreur création document:", error)
      showNotification("error", "Erreur lors de la création du document")
    }

    setSubmitting(false)
  }

  const handleDeleteDocument = async () => {
    if (!selectedDocument) return

    try {
      const response = await fetch(`${DOCUMENTS_API_URL}?action=delete&id=${selectedDocument.id}`, {
        method: "DELETE",
      })
      const result = await response.json()

      if (result.success) {
        showNotification("success", "Document supprimé avec succès")
        setDocuments((prev) => prev.filter((d) => d.id !== selectedDocument.id))
        setDeleteModalVisible(false)
        setSelectedDocument(null)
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
        showNotification("error", "Impossible d'ouvrir ce fichier")
      }
    } catch (error) {
      console.error("Erreur ouverture PDF:", error)
      showNotification("error", "Impossible d'ouvrir le fichier PDF")
    }
  }

  const resetForm = () => {
    setTitre("")
    setSelectedFile(null)
  }

  // Filter documents
  const filteredDocuments = documents.filter((doc) => {
    const query = searchQuery.toLowerCase()
    return (
      doc.titre?.toLowerCase().includes(query) ||
      doc.fichier_nom?.toLowerCase().includes(query) ||
      doc.nom_createur?.toLowerCase().includes(query) ||
      doc.prenom_createur?.toLowerCase().includes(query)
    )
  })

  const stats = {
    total: documents.length,
    totalSize: documents.reduce((acc, d) => acc + (d.fichier_taille || 0), 0),
  }

  const formatDateDisplay = (dateString: string) => {
    if (!dateString) return ""
    const date = new Date(dateString)
    return date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Ko"
    const k = 1024
    const sizes = ["octets", "Ko", "Mo", "Go"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i]
  }

  const renderDocumentItemGrid = ({ item }: { item: DocumentOfficiel }) => (
    <TouchableOpacity
      style={styles.documentCard}
      onPress={() => {
        setSelectedDocument(item)
        setDetailModalVisible(true)
      }}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={styles.pdfIconContainer}>
          <Ionicons name="document-text" size={32} color="#EF4444" />
        </View>
        <TouchableOpacity style={styles.downloadIconButton} onPress={() => openPdfFile(item.fichier_url)}>
          <Ionicons name="download-outline" size={20} color="#059669" />
        </TouchableOpacity>
      </View>

      <Text style={styles.cardTitle} numberOfLines={2}>
        {item.titre}
      </Text>

      <View style={styles.cardFooter}>
        <View style={styles.metaRow}>
          <Ionicons name="person-outline" size={14} color="#6B7280" />
          <Text style={styles.metaText} numberOfLines={1}>
            {item.prenom_createur} {item.nom_createur}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={14} color="#6B7280" />
          <Text style={styles.metaText}>{formatDateDisplay(item.created_at)}</Text>
        </View>

        <View style={styles.sizeTag}>
          <Text style={styles.sizeText}>{formatFileSize(item.fichier_taille)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  )

  const renderDocumentItemList = ({ item }: { item: DocumentOfficiel }) => (
    <TouchableOpacity
      style={styles.documentCardList}
      onPress={() => {
        setSelectedDocument(item)
        setDetailModalVisible(true)
      }}
      activeOpacity={0.7}
    >
      <View style={styles.pdfIconContainerList}>
        <Ionicons name="document-text" size={28} color="#EF4444" />
      </View>

      <View style={styles.listItemContent}>
        <Text style={styles.listItemTitle} numberOfLines={1}>
          {item.titre}
        </Text>

        <View style={styles.listItemMeta}>
          <View style={styles.listMetaItem}>
            <Ionicons name="person-outline" size={12} color="#6B7280" />
            <Text style={styles.listMetaText} numberOfLines={1}>
              {item.prenom_createur} {item.nom_createur}
            </Text>
          </View>

          <View style={styles.listMetaItem}>
            <Ionicons name="calendar-outline" size={12} color="#6B7280" />
            <Text style={styles.listMetaText}>{formatDateDisplay(item.created_at)}</Text>
          </View>

          <View style={styles.listSizeTag}>
            <Text style={styles.listSizeText}>{formatFileSize(item.fichier_taille)}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.listDownloadButton} onPress={() => openPdfFile(item.fichier_url)}>
        <Ionicons name="download-outline" size={20} color="#059669" />
      </TouchableOpacity>
    </TouchableOpacity>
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
            <Text style={styles.headerTitle}>Documents Officiels</Text>
            <Text style={styles.headerSubtitle}>Bibliothèque AEEMCI</Text>
          </View>
          <TouchableOpacity style={styles.addButton} onPress={() => setAddModalVisible(true)}>
            <Ionicons name="add" size={26} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Documents</Text>
          </View>
          <View style={styles.statCardLarge}>
            <Text style={styles.statNumber}>{formatFileSize(stats.totalSize)}</Text>
            <Text style={styles.statLabel}>Stockage Total</Text>
          </View>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un document..."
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

        {/* View mode toggle */}
        <View style={styles.viewModeContainer}>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === "grid" && styles.viewModeButtonActive]}
            onPress={() => setViewMode("grid")}
          >
            <Ionicons name="grid" size={20} color={viewMode === "grid" ? "#fff" : "#6B7280"} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewModeButton, viewMode === "list" && styles.viewModeButtonActive]}
            onPress={() => setViewMode("list")}
          >
            <Ionicons name="list" size={20} color={viewMode === "list" ? "#fff" : "#6B7280"} />
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View style={[styles.listContainer, { opacity: fadeAnim }]}>
        <FlatList
          data={filteredDocuments}
          renderItem={viewMode === "grid" ? renderDocumentItemGrid : renderDocumentItemList}
          keyExtractor={(item) => item.id.toString()}
          key={viewMode}
          numColumns={viewMode === "grid" ? 2 : 1}
          columnWrapperStyle={viewMode === "grid" ? styles.row : undefined}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} tintColor="#059669" />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="folder-open-outline" size={64} color="#D1D5DB" />
              </View>
              <Text style={styles.emptyText}>Aucun document disponible</Text>
              <Text style={styles.emptySubtext}>Ajoutez votre premier document officiel</Text>
            </View>
          }
        />
      </Animated.View>

      {/* Add Modal */}
      <Modal visible={addModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingTop: insets.top + 10 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nouveau Document</Text>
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
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Ajouté par</Text>
                    <View style={styles.readonlyInput}>
                      <Ionicons name="person" size={20} color="#6B7280" style={{ marginRight: 8 }} />
                      <Text style={styles.readonlyText}>
                        {userInfo.prenom} {userInfo.nom}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Titre du document *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ex: Statuts et Règlement Intérieur 2024"
                      placeholderTextColor="#9CA3AF"
                      value={titre}
                      onChangeText={setTitre}
                      maxLength={200}
                    />
                    <Text style={styles.helperText}>{titre.length}/200 caractères</Text>
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Fichier PDF *</Text>
                    <TouchableOpacity style={styles.fileUploadButton} onPress={handlePickFile}>
                      <Ionicons name="cloud-upload-outline" size={32} color="#059669" />
                      <Text style={styles.fileUploadText}>
                        {selectedFile ? selectedFile.name : "Sélectionner un fichier PDF"}
                      </Text>
                      <Text style={styles.fileUploadSubtext}>
                        {selectedFile ? `${formatFileSize(selectedFile.size)}` : "Format accepté: PDF uniquement"}
                      </Text>
                    </TouchableOpacity>
                    {selectedFile && (
                      <View style={styles.selectedFileInfo}>
                        <Ionicons name="document-text" size={24} color="#EF4444" />
                        <View style={styles.selectedFileDetails}>
                          <Text style={styles.selectedFileName} numberOfLines={1}>
                            {selectedFile.name}
                          </Text>
                          <Text style={styles.selectedFileSize}>{formatFileSize(selectedFile.size)}</Text>
                        </View>
                        <TouchableOpacity onPress={() => setSelectedFile(null)}>
                          <Ionicons name="close-circle" size={24} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                    onPress={handleSubmitDocument}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <View style={styles.submittingContainer}>
                        <ActivityIndicator size="small" color="#fff" />
                        <Text style={styles.submitButtonText}>{uploadingFile ? "Upload..." : "Enregistrement..."}</Text>
                      </View>
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle" size={20} color="#fff" />
                        <Text style={styles.submitButtonText}>Ajouter le document</Text>
                      </>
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
              <Text style={styles.modalTitle}>Détails</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Ionicons name="close" size={24} color="#374151" />
              </TouchableOpacity>
            </View>

            {selectedDocument && (
              <FlatList
                data={[1]}
                renderItem={() => (
                  <View style={styles.detailContainer}>
                    <View style={styles.detailIconHeader}>
                      <View style={styles.detailIconCircle}>
                        <Ionicons name="document-text" size={40} color="#EF4444" />
                      </View>
                    </View>

                    <Text style={styles.detailTitle}>{selectedDocument.titre}</Text>

                    <View style={styles.detailDivider} />

                    <View style={styles.detailRow}>
                      <View style={styles.detailRowIcon}>
                        <Ionicons name="person" size={18} color="#059669" />
                      </View>
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Ajouté par</Text>
                        <Text style={styles.detailValue}>
                          {selectedDocument.prenom_createur} {selectedDocument.nom_createur}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailRowIcon}>
                        <Ionicons name="calendar" size={18} color="#059669" />
                      </View>
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Date d'ajout</Text>
                        <Text style={styles.detailValue}>{formatDateDisplay(selectedDocument.created_at)}</Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailRowIcon}>
                        <Ionicons name="document" size={18} color="#059669" />
                      </View>
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Nom du fichier</Text>
                        <Text style={styles.detailValue} numberOfLines={2}>
                          {selectedDocument.fichier_nom}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <View style={styles.detailRowIcon}>
                        <Ionicons name="cloud" size={18} color="#059669" />
                      </View>
                      <View style={styles.detailRowContent}>
                        <Text style={styles.detailLabel}>Taille</Text>
                        <Text style={styles.detailValue}>{formatFileSize(selectedDocument.fichier_taille)}</Text>
                      </View>
                    </View>

                    <View style={styles.detailActions}>
                      <TouchableOpacity
                        style={styles.openPdfButton}
                        onPress={() => openPdfFile(selectedDocument.fichier_url)}
                      >
                        <Ionicons name="eye" size={20} color="#fff" />
                        <Text style={styles.openPdfButtonText}>Ouvrir</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.downloadButton}
                        onPress={() => openPdfFile(selectedDocument.fichier_url)}
                      >
                        <Ionicons name="download" size={20} color="#059669" />
                        <Text style={styles.downloadButtonText}>Télécharger</Text>
                      </TouchableOpacity>
                    </View>

                    {userInfo.matricule === selectedDocument.matricule_createur && (
                      <TouchableOpacity
                        style={styles.deleteButtonDetail}
                        onPress={() => {
                          setDetailModalVisible(false)
                          setDeleteModalVisible(true)
                        }}
                      >
                        <Ionicons name="trash-outline" size={20} color="#EF4444" />
                        <Text style={styles.deleteButtonDetailText}>Supprimer</Text>
                      </TouchableOpacity>
                    )}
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
            <View style={styles.deleteIconContainer}>
              <Ionicons name="warning" size={48} color="#EF4444" />
            </View>
            <Text style={styles.deleteModalTitle}>Supprimer ce document ?</Text>
            <Text style={styles.deleteModalText}>
              Cette action est irréversible. Le document sera définitivement supprimé.
            </Text>
            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.cancelDeleteButton}
                onPress={() => {
                  setDeleteModalVisible(false)
                  setSelectedDocument(null)
                }}
              >
                <Text style={styles.cancelDeleteButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmDeleteButton} onPress={handleDeleteDocument}>
                <Ionicons name="trash" size={18} color="#fff" />
                <Text style={styles.confirmDeleteButtonText}>Supprimer</Text>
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
    backgroundColor: "#F9FAFB",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  loadingText: {
    marginTop: 12,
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
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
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
    marginLeft: 10,
    fontSize: 14,
    flex: 1,
    fontWeight: "500",
  },
  header: {
    backgroundColor: "#059669",
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
  },
  headerSubtitle: {
    fontSize: 15,
    color: "#D1FAE5",
    marginTop: 4,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  statsContainer: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  statCardLarge: {
    flex: 1.5,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
  },
  statLabel: {
    fontSize: 13,
    color: "#D1FAE5",
    marginTop: 4,
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#374151",
  },
  viewModeContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  viewModeButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  viewModeButtonActive: {
    backgroundColor: "#059669",
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    padding: 16,
  },
  row: {
    justifyContent: "space-between",
  },
  documentCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    margin: 6,
    minHeight: 180,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  documentCardList: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  pdfIconContainerList: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  listItemContent: {
    flex: 1,
    marginRight: 8,
  },
  listItemTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 6,
  },
  listItemMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  listMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  listMetaText: {
    fontSize: 11,
    color: "#6B7280",
  },
  listSizeTag: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  listSizeText: {
    fontSize: 10,
    color: "#059669",
    fontWeight: "600",
  },
  listDownloadButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#D1FAE5",
    justifyContent: "center",
    alignItems: "center",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  pdfIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
  },
  downloadIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#D1FAE5",
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 12,
    lineHeight: 20,
  },
  cardFooter: {
    marginTop: "auto",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  metaText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 6,
    flex: 1,
  },
  sizeTag: {
    alignSelf: "flex-start",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  sizeText: {
    fontSize: 11,
    color: "#059669",
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#374151",
    marginTop: 12,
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
    fontSize: 20,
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
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  readonlyInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  readonlyText: {
    fontSize: 15,
    color: "#6B7280",
  },
  textInput: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    fontSize: 15,
    color: "#111827",
  },
  helperText: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 6,
  },
  fileUploadButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    paddingVertical: 32,
    borderWidth: 2,
    borderColor: "#D1FAE5",
    borderStyle: "dashed",
  },
  fileUploadText: {
    marginTop: 12,
    fontSize: 15,
    color: "#374151",
    fontWeight: "500",
  },
  fileUploadSubtext: {
    marginTop: 4,
    fontSize: 13,
    color: "#9CA3AF",
  },
  selectedFileInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    padding: 12,
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
  },
  selectedFileDetails: {
    flex: 1,
    marginLeft: 10,
  },
  selectedFileName: {
    fontSize: 14,
    color: "#059669",
    fontWeight: "500",
  },
  selectedFileSize: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  submitButton: {
    flexDirection: "row",
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    gap: 8,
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
    gap: 10,
  },
  detailModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%",
    paddingBottom: 24,
  },
  detailContainer: {
    padding: 20,
  },
  detailIconHeader: {
    alignItems: "center",
    marginBottom: 16,
  },
  detailIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
    marginBottom: 20,
  },
  detailDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 20,
  },
  detailRow: {
    flexDirection: "row",
    marginBottom: 20,
  },
  detailRowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#D1FAE5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  detailRowContent: {
    flex: 1,
    justifyContent: "center",
  },
  detailLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 15,
    color: "#111827",
    fontWeight: "600",
  },
  detailSubvalue: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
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
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  openPdfButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  downloadButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  downloadButtonText: {
    color: "#059669",
    fontSize: 16,
    fontWeight: "600",
  },
  deleteButtonDetail: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FEE2E2",
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 12,
    gap: 8,
  },
  deleteButtonDetailText: {
    color: "#EF4444",
    fontSize: 16,
    fontWeight: "600",
  },
  deleteModal: {
    backgroundColor: "#fff",
    marginHorizontal: 32,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
  },
  deleteIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginTop: 8,
    textAlign: "center",
  },
  deleteModalText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  deleteModalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
    width: "100%",
  },
  cancelDeleteButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  cancelDeleteButtonText: {
    color: "#6B7280",
    fontSize: 16,
    fontWeight: "600",
  },
  confirmDeleteButton: {
    flex: 1,
    flexDirection: "row",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmDeleteButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
})
