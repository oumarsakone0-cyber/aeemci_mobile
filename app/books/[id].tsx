import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

export default function BookDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const [borrowModalVisible, setBorrowModalVisible] = useState(false);
  const [borrowData, setBorrowData] = useState({
    matricule: "",
    dateDebut: "",
    dateFin: ""
  });

  const book = {
    title: String(params.title || ''),
    author: String(params.author || ''),
    image: String(params.image || ''),
    available: String(params.available || ''),
    description: String(params.description || ''),
    demandes: parseInt(String(params.demandes || '0')),
    pdf_url: String(params.pdf_url || '')
  };

  const isAvailableOnline = book.available === "En ligne";
  const isAvailableAtSiege = book.available === "Au siège";

  const handleDownloadPDF = async () => {
    if (book.pdf_url) {
      try {
        await Linking.openURL(book.pdf_url);
      } catch (error) {
        Alert.alert("Erreur", "Impossible d'ouvrir le PDF");
      }
    }
  };

  const handleBorrowBook = () => {
    if (!borrowData.matricule || !borrowData.dateDebut || !borrowData.dateFin) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs");
      return;
    }

    // Validation des dates
    const debut = new Date(borrowData.dateDebut);
    const fin = new Date(borrowData.dateFin);
    
    if (fin <= debut) {
      Alert.alert("Erreur", "La date de fin doit être après la date de début");
      return;
    }

    console.log("Demande de prêt:", {
      livre: book.title,
      ...borrowData
    });

    // Ici vous pouvez ajouter l'appel API pour enregistrer le prêt
    Alert.alert(
      "Succès", 
      "Votre demande de prêt a été enregistrée",
      [{ text: "OK", onPress: () => {
        setBorrowModalVisible(false);
        setBorrowData({ matricule: "", dateDebut: "", dateFin: "" });
      }}]
    );
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backBtn}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Détails du livre</Text>
          <TouchableOpacity style={styles.favoriteBtn}>
            <Ionicons name="heart-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* IMAGE ET INFOS PRINCIPALES */}
          <View style={styles.bookCard}>
            <Image 
              source={{ uri: book.image || "https://via.placeholder.com/300x400" }} 
              style={styles.bookImage}
            />
            
            <View style={styles.bookInfo}>
              <Text style={styles.bookTitle}>{book.title}</Text>
              <Text style={styles.bookAuthor}>Par {book.author}</Text>
              
              {/* Badge de disponibilité */}
              <View style={[
                styles.availabilityBadge,
                { 
                  backgroundColor: isAvailableOnline ? "#DBEAFE" : 
                                   isAvailableAtSiege ? "#D1FAE5" : "#FEE2E2"
                }
              ]}>
                <Ionicons 
                  name={isAvailableOnline ? "cloud-download" : 
                        isAvailableAtSiege ? "checkmark-circle" : "time"} 
                  size={16} 
                  color={isAvailableOnline ? "#2563EB" : 
                         isAvailableAtSiege ? "#059669" : "#DC2626"} 
                />
                <Text style={[
                  styles.availabilityText,
                  { 
                    color: isAvailableOnline ? "#2563EB" : 
                           isAvailableAtSiege ? "#059669" : "#DC2626"
                  }
                ]}>
                  {book.available}
                </Text>
              </View>

              {/* Statistiques */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Ionicons name="people" size={18} color="#6B7280" />
                  <Text style={styles.statText}>{book.demandes} demandes</Text>
                </View>
                <View style={styles.statItem}>
                  <Ionicons name="star" size={18} color="#F59E0B" />
                  <Text style={styles.statText}>4.5/5</Text>
                </View>
              </View>
            </View>
          </View>

          {/* DESCRIPTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="document-text" size={20} color="#059669" />
              <Text style={styles.sectionTitle}>Description</Text>
            </View>
            <Text style={styles.description}>
              {book.description || "Aucune description disponible pour ce livre."}
            </Text>
          </View>

          {/* INFORMATIONS SUPPLÉMENTAIRES */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="information-circle" size={20} color="#059669" />
              <Text style={styles.sectionTitle}>Informations</Text>
            </View>
            
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Auteur</Text>
              <Text style={styles.infoValue}>{book.author}</Text>
            </View>
            <View style={styles.infoDivider} />
            
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Disponibilité</Text>
              <Text style={styles.infoValue}>{book.available}</Text>
            </View>
            <View style={styles.infoDivider} />
            
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Catégorie</Text>
              <Text style={styles.infoValue}>Littérature</Text>
            </View>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* BOUTONS D'ACTION */}
        <View style={styles.actionContainer}>
          {isAvailableOnline && (
            <TouchableOpacity 
              style={styles.primaryBtn}
              onPress={handleDownloadPDF}
            >
              <Ionicons name="cloud-download" size={22} color="#fff" />
              <Text style={styles.primaryBtnText}>Télécharger / Ouvrir le PDF</Text>
            </TouchableOpacity>
          )}

          {isAvailableAtSiege && (
            <TouchableOpacity 
              style={styles.primaryBtn}
              onPress={() => setBorrowModalVisible(true)}
            >
              <Ionicons name="book" size={22} color="#fff" />
              <Text style={styles.primaryBtnText}>Emprunter ce livre</Text>
            </TouchableOpacity>
          )}

          {!isAvailableOnline && !isAvailableAtSiege && (
            <View style={styles.unavailableContainer}>
              <Ionicons name="time" size={24} color="#DC2626" />
              <Text style={styles.unavailableText}>Ce livre est actuellement emprunté</Text>
            </View>
          )}
        </View>

        {/* MODAL EMPRUNT */}
        <Modal
          visible={borrowModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setBorrowModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Emprunter "{book.title}"</Text>
                <TouchableOpacity onPress={() => setBorrowModalVisible(false)}>
                  <Ionicons name="close" size={28} color="#333" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    <Ionicons name="card" size={14} color="#374151" /> Matricule du demandeur *
                  </Text>
                  <TextInput
                    placeholder="Ex: ABI-KOU-18-003"
                    placeholderTextColor="#9CA3AF"
                    style={styles.modalInput}
                    value={borrowData.matricule}
                    onChangeText={(text) => setBorrowData({ ...borrowData, matricule: text })}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    <Ionicons name="calendar" size={14} color="#374151" /> Date de début du prêt *
                  </Text>
                  <TextInput
                    placeholder="JJ/MM/AAAA ou AAAA-MM-JJ"
                    placeholderTextColor="#9CA3AF"
                    style={styles.modalInput}
                    value={borrowData.dateDebut}
                    onChangeText={(text) => setBorrowData({ ...borrowData, dateDebut: text })}
                  />
                  <Text style={styles.inputHint}>Format: 03/12/2025 ou 2025-12-03</Text>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    <Ionicons name="calendar" size={14} color="#374151" /> Date de fin du prêt *
                  </Text>
                  <TextInput
                    placeholder="JJ/MM/AAAA ou AAAA-MM-JJ"
                    placeholderTextColor="#9CA3AF"
                    style={styles.modalInput}
                    value={borrowData.dateFin}
                    onChangeText={(text) => setBorrowData({ ...borrowData, dateFin: text })}
                  />
                  <Text style={styles.inputHint}>Format: 03/12/2025 ou 2025-12-03</Text>
                </View>

                <View style={styles.noteContainer}>
                  <Ionicons name="information-circle" size={20} color="#2563EB" />
                  <Text style={styles.noteText}>
                    Le livre devra être retourné au siège avant la date de fin indiquée.
                  </Text>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setBorrowModalVisible(false)}
                >
                  <Text style={styles.modalCancelText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modalSubmitBtn,
                    (!borrowData.matricule || !borrowData.dateDebut || !borrowData.dateFin) && 
                    styles.modalSubmitBtnDisabled
                  ]}
                  onPress={handleBorrowBook}
                  disabled={!borrowData.matricule || !borrowData.dateDebut || !borrowData.dateFin}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.modalSubmitText}>Confirmer l'emprunt</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB"
  },

  // HEADER
  header: {
    backgroundColor: "#059669",
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  backBtn: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 8
  },
  headerTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center"
  },
  favoriteBtn: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 8
  },

  // CONTENT
  content: {
    flex: 1
  },

  // BOOK CARD
  bookCard: {
    backgroundColor: "#fff",
    padding: 20,
    alignItems: "center"
  },
  bookImage: {
    width: 200,
    height: 300,
    borderRadius: 16,
    marginBottom: 20,
    backgroundColor: "#F3F4F6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5
  },
  bookInfo: {
    width: "100%",
    alignItems: "center"
  },
  bookTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#111827",
    textAlign: "center",
    marginBottom: 8
  },
  bookAuthor: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 16
  },
  availabilityBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    marginBottom: 16
  },
  availabilityText: {
    fontSize: 14,
    fontWeight: "700"
  },
  statsRow: {
    flexDirection: "row",
    gap: 24
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  statText: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500"
  },

  // SECTIONS
  section: {
    backgroundColor: "#fff",
    marginTop: 12,
    padding: 20
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827"
  },
  description: {
    fontSize: 15,
    color: "#374151",
    lineHeight: 24
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12
  },
  infoLabel: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "500"
  },
  infoValue: {
    fontSize: 15,
    color: "#111827",
    fontWeight: "600"
  },
  infoDivider: {
    height: 1,
    backgroundColor: "#F3F4F6"
  },

  // ACTION BUTTONS
  actionContainer: {
    position: "absolute",
    bottom: 0,
    paddingBottom: 40,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#059669",
    paddingVertical: 16,
    borderRadius: 14,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4
  },
  primaryBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold"
  },
  unavailableContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#FEE2E2",
    paddingVertical: 16,
    borderRadius: 14
  },
  unavailableText: {
    color: "#DC2626",
    fontSize: 15,
    fontWeight: "600"
  },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end"
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%"
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6"
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    flex: 1,
    paddingRight: 10
  },
  modalBody: {
    padding: 20
  },
  inputGroup: {
    marginBottom: 20
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#F9FAFB"
  },
  inputHint: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 6,
    fontStyle: "italic"
  },
  noteContainer: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#EFF6FF",
    padding: 16,
    borderRadius: 12,
    marginTop: 8
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    color: "#1E40AF",
    lineHeight: 18
  },
  modalFooter: {
    flexDirection: "row",
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6"
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#F3F4F6"
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151"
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
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3
  },
  modalSubmitBtnDisabled: {
    backgroundColor: "#9CA3AF",
    shadowOpacity: 0,
    elevation: 0
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff"
  }
});