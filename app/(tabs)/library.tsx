import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Modal,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from "react-native";

const API_BASE_URL = "https://sogetrag.com/api/bibliotheque.php";

export default function BooksListScreen() {
  const router = useRouter();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [menuVisible, setMenuVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState("Tous");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [newBook, setNewBook] = useState({ 
    titre: "", 
    auteur: "",
    image: "", 
    pdf: "",
    description: ""
  });

  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    loadBooks();
  }, []);

  const loadBooks = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}?action=books&_=${Math.random()}`);
      const data = await response.json();
      if (data.success) {
        const enriched = data.data.map((book) => ({
          ...book,
          demandes: Math.floor(Math.random() * 5),
        }));
        setBooks(enriched);
      }
    } catch (error) {
      console.error("Error loading books:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadBooks();
  };

  const openBook = (book) => {
    router.push({
      pathname: `/books/${book.id}`,
      params: {
        title: book.titre,
        author: book.auteur,
        image: book.image_url,
        available: book.disponibilite_text,
        description: book.description,
        demandes: book.demandes,
        pdf_url: book.pdf_url,
      },
    });
  };

  const filteredBooks = useMemo(() => {
    let result = books;
    
    // Filtre par recherche
    if (searchText) {
      result = result.filter(
        (b) =>
          b.titre.toLowerCase().includes(searchText.toLowerCase()) ||
          b.auteur.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    // Filtre par disponibilité
    if (selectedFilter !== "Tous") {
      result = result.filter((b) => b.disponibilite_text === selectedFilter);
    }

    return result;
  }, [books, searchText, selectedFilter]);

  const handleOutsidePress = () => {
    if (menuVisible) setMenuVisible(false);
    Keyboard.dismiss();
  };

  const handleAddBook = () => {
    if (!newBook.titre || !newBook.auteur) {
      alert("Veuillez remplir au moins le titre et l'auteur");
      return;
    }
    console.log("Ajouter livre:", newBook);
    setModalVisible(false);
    setNewBook({ titre: "", auteur: "", image: "", pdf: "", description: "" });
    // Ici vous pouvez ajouter l'appel API pour créer le livre
  };

  const stats = useMemo(() => {
    const total = books.length;
    const available = books.filter(b => b.disponibilite_text === "Au siège").length;
    const borrowed = books.filter(b => b.disponibilite_text === "En ligne").length;
    return { total, available, borrowed };
  }, [books]);

  const renderListItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.bookListItem} 
      onPress={() => openBook(item)}
      activeOpacity={0.7}
    >
      <Image source={{ uri: item.image_url }} style={styles.bookListImage} />
      <View style={styles.bookListInfo}>
        <Text style={styles.bookListTitle} numberOfLines={2}>{item.titre}</Text>
        <Text style={styles.bookListAuthor} numberOfLines={1}>{item.auteur}</Text>
        <View style={styles.bookListFooter}>
          <View style={[
            styles.availabilityBadge,
            { backgroundColor: item.disponibilite_text === "Au siège" ? "#D1FAE5" : "#FEE2E2" }
          ]}>
            <Ionicons 
              name={item.disponibilite_text === "Au siège" ? "checkmark-circle" : "time"} 
              size={14} 
              color={item.disponibilite_text === "Au siège" ? "#059669" : "#DC2626"} 
            />
            <Text style={[
              styles.availabilityText,
              { color: item.disponibilite_text === "Au siège" ? "#059669" : "#DC2626" }
            ]}>
              {item.disponibilite_text}
            </Text>
          </View>
          {item.demandes > 0 && (
            <View style={styles.demandesBadge}>
              <Ionicons name="people" size={12} color="#6B7280" />
              <Text style={styles.demandesText}>{item.demandes}</Text>
            </View>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
    </TouchableOpacity>
  );

  const renderGridItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.bookGridItem} 
      onPress={() => openBook(item)}
      activeOpacity={0.7}
    >
      <View style={styles.bookGridImageContainer}>
        <Image source={{ uri: item.image_url }} style={styles.bookGridImage} />
        {item.disponibilite_text !== "Au siège" && (
          <View style={styles.unavailableOverlay}>
            <Ionicons name="time" size={20} color="#fff" />
          </View>
        )}
      </View>
      <View style={styles.bookGridInfo}>
        <Text style={styles.bookGridTitle} numberOfLines={2}>{item.titre}</Text>
        <Text style={styles.bookGridAuthor} numberOfLines={1}>{item.auteur}</Text>
      </View>
    </TouchableOpacity>
  );

  const filterOptions = ["Tous", "Au siège", "En ligne"];

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />
      <TouchableWithoutFeedback onPress={handleOutsidePress}>
        <View style={styles.container}>
          {/* HEADER */}
          <View style={styles.headerContainer}>
            <View style={styles.header}>
              <View style={styles.headerTop}>
                <Text style={styles.headerTitle}>Bibliothèque</Text>
                <View style={styles.headerActions}>
                  <TouchableOpacity 
                    style={styles.headerIconBtn}
                    onPress={() => setViewMode(viewMode === "list" ? "grid" : "list")}
                  >
                    <Ionicons 
                      name={viewMode === "list" ? "grid" : "list"} 
                      size={22} 
                      color="#fff" 
                    />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.headerIconBtn}
                    onPress={() => setMenuVisible(!menuVisible)}
                  >
                    <Ionicons name="ellipsis-vertical" size={24} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Stats rapides */}
              <View style={styles.statsContainer}>
                <View style={styles.statItem}>
                  <Ionicons name="library" size={20} color="#fff" />
                  <Text style={styles.statValue}>{stats.total}</Text>
                  <Text style={styles.statLabel}>Total</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                  <Text style={styles.statValue}>{stats.available}</Text>
                  <Text style={styles.statLabel}>Au Siège</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Ionicons name="time" size={20} color="#F59E0B" />
                  <Text style={styles.statValue}>{stats.borrowed}</Text>
                  <Text style={styles.statLabel}>En Ligne</Text>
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
              <View ref={dropdownRef} style={styles.dropdown}>
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    setModalVisible(true);
                  }}
                >
                  <Ionicons name="add-circle-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Ajouter un livre</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    router.push("/my-borrows");
                  }}
                >
                  <Ionicons name="book-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Mes emprunts</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    router.push("/my-additions");
                  }}
                >
                  <Ionicons name="documents-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Mes ajouts</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    router.push("/my-favorites");
                  }}
                >
                  <Ionicons name="heart-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Mes favoris</Text>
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
                placeholder="Rechercher un livre ou auteur..."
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
            
            <TouchableOpacity 
              style={styles.filterBtn}
              onPress={() => setFilterModalVisible(true)}
            >
              <Ionicons name="filter" size={20} color="#059669" />
              {selectedFilter !== "Tous" && <View style={styles.filterDot} />}
            </TouchableOpacity>
          </View>

          {/* Filtre actif */}
          {selectedFilter !== "Tous" && (
            <View style={styles.activeFilterBanner}>
              <View style={styles.activeFilterContent}>
                <Ionicons name="funnel" size={16} color="#059669" />
                <Text style={styles.activeFilterText}>Filtré par: {selectedFilter}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedFilter("Tous")}>
                <Ionicons name="close-circle" size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>
          )}

          {/* LISTE DES LIVRES */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>Chargement des livres...</Text>
            </View>
          ) : filteredBooks.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="book-outline" size={80} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>Aucun livre trouvé</Text>
              <Text style={styles.emptyText}>
                {searchText 
                  ? "Aucun résultat pour votre recherche" 
                  : "La bibliothèque est vide pour le moment"}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredBooks}
              keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
              renderItem={viewMode === "list" ? renderListItem : renderGridItem}
              numColumns={viewMode === "grid" ? 2 : 1}
              key={viewMode}
              contentContainerStyle={[
                styles.listContent,
                viewMode === "grid" && styles.gridContent
              ]}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} />
              }
              showsVerticalScrollIndicator={false}
            />
          )}

          {/* MODAL FILTRE */}
          <Modal
            visible={filterModalVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setFilterModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.filterModalContent}>
                <View style={styles.filterModalHeader}>
                  <Text style={styles.filterModalTitle}>Filtrer par disponibilité</Text>
                  <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>
                
                {filterOptions.map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.filterOption,
                      selectedFilter === option && styles.filterOptionSelected
                    ]}
                    onPress={() => {
                      setSelectedFilter(option);
                      setFilterModalVisible(false);
                    }}
                  >
                    <Text style={[
                      styles.filterOptionText,
                      selectedFilter === option && styles.filterOptionTextSelected
                    ]}>
                      {option}
                    </Text>
                    {selectedFilter === option && (
                      <Ionicons name="checkmark-circle" size={20} color="#059669" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </Modal>

          {/* MODAL AJOUT LIVRE */}
          <Modal
            animationType="slide"
            transparent={true}
            visible={modalVisible}
            onRequestClose={() => setModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Ajouter un livre</Text>
                  <TouchableOpacity onPress={() => setModalVisible(false)}>
                    <Ionicons name="close" size={28} color="#333" />
                  </TouchableOpacity>
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="book" size={14} color="#374151" /> Titre du livre *
                    </Text>
                    <TextInput
                      placeholder="Ex: L'Art de la guerre"
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newBook.titre}
                      onChangeText={(text) => setNewBook({ ...newBook, titre: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="person" size={14} color="#374151" /> Auteur *
                    </Text>
                    <TextInput
                      placeholder="Ex: Sun Tzu"
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newBook.auteur}
                      onChangeText={(text) => setNewBook({ ...newBook, auteur: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="image" size={14} color="#374151" /> URL de l'image
                    </Text>
                    <TextInput
                      placeholder="https://exemple.com/image.jpg"
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newBook.image}
                      onChangeText={(text) => setNewBook({ ...newBook, image: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="document" size={14} color="#374151" /> URL du PDF
                    </Text>
                    <TextInput
                      placeholder="https://exemple.com/livre.pdf"
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newBook.pdf}
                      onChangeText={(text) => setNewBook({ ...newBook, pdf: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="text" size={14} color="#374151" /> Description
                    </Text>
                    <TextInput
                      placeholder="Décrivez brièvement le livre..."
                      placeholderTextColor="#9CA3AF"
                      style={[styles.modalInput, styles.textArea]}
                      value={newBook.description}
                      onChangeText={(text) => setNewBook({ ...newBook, description: text })}
                      multiline
                      numberOfLines={4}
                      textAlignVertical="top"
                    />
                  </View>
                </View>

                <View style={styles.modalFooter}>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text style={styles.modalCancelText}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.modalSubmitBtn,
                      (!newBook.titre || !newBook.auteur) && styles.modalSubmitBtnDisabled
                    ]}
                    onPress={handleAddBook}
                    disabled={!newBook.titre || !newBook.auteur}
                  >
                    <Ionicons name="add-circle" size={20} color="#fff" />
                    <Text style={styles.modalSubmitText}>Ajouter</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </View>
      </TouchableWithoutFeedback>
    </>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: "#F9FAFB" 
  },

  // HEADER
  headerContainer: {
    backgroundColor: "#059669",
    paddingBottom: 20
  },
  header: {
    paddingTop: 48,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20
  },
  headerTitle: { 
    color: "#fff", 
    fontSize: 24, 
    fontWeight: "bold"
  },
  headerActions: {
    flexDirection: "row",
    gap: 8
  },
  headerIconBtn: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 8
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingVertical: 16,
    borderRadius: 16,
    backdropFilter: "blur(10px)"
  },
  statItem: {
    alignItems: "center",
    flex: 1
  },
  statValue: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 4
  },
  statLabel: {
    color: "#D1FAE5",
    fontSize: 11,
    marginTop: 2
  },
  statDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.2)"
  },

  // DROPDOWN
  dropdownOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998
  },
  dropdown: {
    position: "absolute",
    top: 120,
    right: 20,
    backgroundColor: "#fff",
    minWidth: 200,
    borderRadius: 16,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    zIndex: 999,
    paddingVertical: 8
  },
  dropdownItem: { 
    paddingVertical: 14, 
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  dropdownText: { 
    fontSize: 15, 
    fontWeight: "500", 
    color: "#374151" 
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginHorizontal: 12
  },

  // RECHERCHE
  searchSection: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: "#F9FAFB"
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
    shadowRadius: 3
  },
  searchIcon: {
    marginRight: 8
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827"
  },
  clearSearchBtn: {
    padding: 4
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
    position: "relative"
  },
  filterDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444"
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
    borderBottomColor: "#D1FAE5"
  },
  activeFilterContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  activeFilterText: {
    color: "#059669",
    fontSize: 14,
    fontWeight: "600"
  },

  // LOADING & EMPTY
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40
  },
  loadingText: {
    marginTop: 16,
    fontSize: 15,
    color: "#6B7280"
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 40
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#374151",
    marginTop: 16,
    marginBottom: 8
  },
  emptyText: {
    fontSize: 15,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 22
  },

  // LISTE
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20
  },
  bookListItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginBottom: 12,
    borderRadius: 16,
    padding: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3
  },
  bookListImage: {
    width: 60,
    height: 90,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: "#F3F4F6"
  },
  bookListInfo: {
    flex: 1
  },
  bookListTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4
  },
  bookListAuthor: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 8
  },
  bookListFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  availabilityBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4
  },
  availabilityText: {
    fontSize: 12,
    fontWeight: "600"
  },
  demandesBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  demandesText: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500"
  },

  // GRILLE
  gridContent: {
    paddingHorizontal: 16
  },
  bookGridItem: {
    flex: 1,
    margin: 6,
    maxWidth: "48%",
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3
  },
  bookGridImageContainer: {
    position: "relative",
    width: "100%",
    height: 220,
    backgroundColor: "#F3F4F6"
  },
  bookGridImage: {
    width: "100%",
    height: "100%"
  },
  unavailableOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center"
  },
  bookGridInfo: {
    padding: 12
  },
  bookGridTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
    lineHeight: 18
  },
  bookGridAuthor: {
    fontSize: 12,
    color: "#6B7280"
  },

  // MODALS
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20
  },

  // Modal Filtre
  filterModalContent: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20
  },
  filterModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20
  },
  filterModalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827"
  },
  filterOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: "#F9FAFB"
  },
  filterOptionSelected: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#D1FAE5"
  },
  filterOptionText: {
    fontSize: 16,
    color: "#374151",
    fontWeight: "500"
  },
  filterOptionTextSelected: {
    color: "#059669",
    fontWeight: "600"
  },

  // Modal Ajout
  modalContent: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "#fff",
    borderRadius: 20,
    maxHeight: "90%"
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
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827"
  },
  modalBody: {
    padding: 20
  },
  inputGroup: {
    marginBottom: 16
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
  textArea: {
    minHeight: 100,
    textAlignVertical: "top"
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
    elevation: 3,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4
  },
  modalSubmitBtnDisabled: {
    backgroundColor: "#9CA3AF",
    elevation: 0,
    shadowOpacity: 0
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff"
  }
});