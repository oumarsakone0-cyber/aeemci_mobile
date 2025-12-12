import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

const API_BASE_URL = "https://sogetrag.com/api/aeemci_videos.php";

// Fonction pour extraire l'ID YouTube depuis une URL
const extractYouTubeId = (url: string) => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return url;
};

// Fonction pour obtenir la miniature YouTube
const getYouTubeThumbnail = (videoId: string) => {
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
};

export default function VideosListScreen() {
  const router = useRouter();
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [menuVisible, setMenuVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState("Tous");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [userMatricule, setUserMatricule] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newVideo, setNewVideo] = useState({
    titre: "",
    description: "",
    youtube_url: "",
    categorie: ""
  });

  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    loadUserData();
    loadCategories();
    loadVideos();
  }, []);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem("USER_LOGGED");
      if (userData) {
        const parsed = JSON.parse(userData);
        setUserMatricule(parsed.matricule || "");
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}?action=categories&_=${Math.random()}`);
      const data = await response.json();
      if (data.success) {
        setCategories(["Tous", ...data.data.map(cat => cat.nom)]);
      }
    } catch (error) {
      console.error("Error loading categories:", error);
    }
  };

  const loadVideos = async () => {
    try {
      let url = `${API_BASE_URL}?action=videos&_=${Math.random()}`;

      if (userMatricule) {
        url += `&matricule_user=${userMatricule}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setVideos(data.data || []);
      } else {
        Alert.alert("Erreur", data.error || "Impossible de charger les vidéos");
      }
    } catch (error) {
      console.error("Error loading videos:", error);
      Alert.alert("Erreur", "Erreur de connexion au serveur");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadVideos();
  };

  const openVideo = (video) => {
  router.push({
    pathname: `/video/${video.id}`,
    params: {
      id: video.id,
      titre: video.titre,
      description: video.description,
      youtube_url: video.youtube_url,
      categorie: video.categorie,
      vues: video.vues,
      duree: video.duree
    }
  });
};


  const filteredVideos = useMemo(() => {
    let result = videos;
    
    if (searchText) {
      result = result.filter(
        (v) =>
          v.titre.toLowerCase().includes(searchText.toLowerCase()) ||
          v.description.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    if (selectedFilter !== "Tous") {
      result = result.filter((v) => v.categorie === selectedFilter);
    }

    return result;
  }, [videos, searchText, selectedFilter]);

  const handleOutsidePress = () => {
    if (menuVisible) setMenuVisible(false);
    Keyboard.dismiss();
  };

  const handleAddVideo = async () => {
    if (!newVideo.titre || !newVideo.youtube_url) {
      Alert.alert("Erreur", "Veuillez remplir au moins le titre et l'URL YouTube");
      return;
    }

    if (!userMatricule) {
      Alert.alert("Erreur", "Vous devez être connecté pour ajouter une vidéo");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}?action=add_video`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          titre: newVideo.titre,
          description: newVideo.description,
          youtube_url: newVideo.youtube_url,
          categorie: newVideo.categorie,
          matricule_uploader: userMatricule
        })
      });

      const data = await response.json();

      if (data.success) {
        Alert.alert("Succès", "Vidéo ajoutée avec succès !");
        setModalVisible(false);
        setNewVideo({ titre: "", description: "", youtube_url: "", categorie: "" });
        loadVideos(); // Recharger la liste
      } else {
        Alert.alert("Erreur", data.error || "Impossible d'ajouter la vidéo");
      }
    } catch (error) {
      console.error("Error adding video:", error);
      Alert.alert("Erreur", "Erreur de connexion au serveur");
    } finally {
      setIsSubmitting(false);
    }
  };

  const stats = useMemo(() => {
    const total = videos.length;
    const totalVues = videos.reduce((acc, v) => acc + (v.vues || 0), 0);
    const categories = [...new Set(videos.map(v => v.categorie))].length;
    return { total, totalVues, categories };
  }, [videos]);

  const renderListItem = ({ item }) => {
    const videoId = extractYouTubeId(item.youtube_url);
    const thumbnail = getYouTubeThumbnail(videoId);
    
    return (
      <TouchableOpacity 
        style={styles.videoListItem} 
        onPress={() => openVideo(item)}
        activeOpacity={0.7}
      >
        <View style={styles.thumbnailContainer}>
          <Image source={{ uri: thumbnail }} style={styles.videoListImage} />
          <View style={styles.playOverlay}>
            <Ionicons name="play-circle" size={40} color="#fff" />
          </View>
          {item.duree && (
            <View style={styles.durationBadge}>
              <Text style={styles.durationText}>{item.duree}</Text>
            </View>
          )}
        </View>
        
        <View style={styles.videoListInfo}>
          <Text style={styles.videoListTitle} numberOfLines={2}>{item.titre}</Text>
          <Text style={styles.videoListDescription} numberOfLines={1}>{item.description}</Text>
          <View style={styles.videoListFooter}>
            <View style={styles.categorieBadge}>
              <Ionicons name="pricetag" size={12} color="#059669" />
              <Text style={styles.categorieText}>{item.categorie}</Text>
            </View>
            {item.vues > 0 && (
              <View style={styles.vuesBadge}>
                <Ionicons name="eye" size={12} color="#6B7280" />
                <Text style={styles.vuesText}>{item.vues} vues</Text>
              </View>
            )}
          </View>
        </View>
        
        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
      </TouchableOpacity>
    );
  };

  const renderGridItem = ({ item }) => {
    const videoId = extractYouTubeId(item.youtube_url);
    const thumbnail = getYouTubeThumbnail(videoId);
    
    return (
      <TouchableOpacity 
        style={styles.videoGridItem} 
        onPress={() => openVideo(item)}
        activeOpacity={0.7}
      >
        <View style={styles.videoGridImageContainer}>
          <Image source={{ uri: thumbnail }} style={styles.videoGridImage} />
          <View style={styles.playOverlay}>
            <Ionicons name="play-circle" size={50} color="#fff" />
          </View>
          {item.duree && (
            <View style={styles.durationBadge}>
              <Text style={styles.durationText}>{item.duree}</Text>
            </View>
          )}
        </View>
        <View style={styles.videoGridInfo}>
          <Text style={styles.videoGridTitle} numberOfLines={2}>{item.titre}</Text>
          <View style={styles.videoGridFooter}>
            <Ionicons name="eye" size={12} color="#6B7280" />
            <Text style={styles.videoGridVues}>{item.vues} vues</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const filterOptions = categories.length > 0 ? categories : ["Tous", "Formation", "Événement", "Éducation", "Spiritualité"];

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />
      <TouchableWithoutFeedback onPress={handleOutsidePress}>
        <View style={styles.container}>
          {/* HEADER */}
          <View style={styles.headerContainer}>
            <View style={styles.header}>
              <View style={styles.headerTop}>
                <Text style={styles.headerTitle}>Vidéothèque</Text>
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
                  <Ionicons name="videocam" size={20} color="#fff" />
                  <Text style={styles.statValue}>{stats.total}</Text>
                  <Text style={styles.statLabel}>Vidéos</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Ionicons name="eye" size={20} color="#10B981" />
                  <Text style={styles.statValue}>{stats.totalVues}</Text>
                  <Text style={styles.statLabel}>Vues totales</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Ionicons name="pricetags" size={20} color="#F59E0B" />
                  <Text style={styles.statValue}>{stats.categories}</Text>
                  <Text style={styles.statLabel}>Catégories</Text>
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
                  <Text style={styles.dropdownText}>Ajouter une vidéo</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    router.push("/my-videos");
                  }}
                >
                  <Ionicons name="videocam-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Mes vidéos</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    router.push("/video-playlists");
                  }}
                >
                  <Ionicons name="list-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Playlists</Text>
                </TouchableOpacity>
                <View style={styles.dropdownDivider} />
                <TouchableOpacity 
                  style={styles.dropdownItem}
                  onPress={() => {
                    setMenuVisible(false);
                    router.push("/video-favorites");
                  }}
                >
                  <Ionicons name="heart-outline" size={20} color="#059669" />
                  <Text style={styles.dropdownText}>Favoris</Text>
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
                placeholder="Rechercher une vidéo..."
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
                <Text style={styles.activeFilterText}>Catégorie: {selectedFilter}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedFilter("Tous")}>
                <Ionicons name="close-circle" size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>
          )}

          {/* LISTE DES VIDÉOS */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>Chargement des vidéos...</Text>
            </View>
          ) : filteredVideos.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="videocam-outline" size={80} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>Aucune vidéo trouvée</Text>
              <Text style={styles.emptyText}>
                {searchText 
                  ? "Aucun résultat pour votre recherche" 
                  : "La vidéothèque est vide pour le moment"}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredVideos}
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
                  <Text style={styles.filterModalTitle}>Filtrer par catégorie</Text>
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

          {/* MODAL AJOUT VIDÉO */}
          <Modal
            animationType="slide"
            transparent={true}
            visible={modalVisible}
            onRequestClose={() => setModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Ajouter une vidéo</Text>
                  <TouchableOpacity onPress={() => setModalVisible(false)}>
                    <Ionicons name="close" size={28} color="#333" />
                  </TouchableOpacity>
                </View>

                <View style={styles.modalBody}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="videocam" size={14} color="#374151" /> Titre de la vidéo *
                    </Text>
                    <TextInput
                      placeholder="Ex: Conférence AEEMCI 2024"
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newVideo.titre}
                      onChangeText={(text) => setNewVideo({ ...newVideo, titre: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="logo-youtube" size={14} color="#374151" /> URL ou ID YouTube *
                    </Text>
                    <TextInput
                      placeholder="Ex: dQw4w9WgXcQ ou https://youtube.com/watch?v=..."
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newVideo.youtube_url}
                      onChangeText={(text) => setNewVideo({ ...newVideo, youtube_url: text })}
                    />
                    <Text style={styles.inputHint}>
                      Vous pouvez coller l'URL complète ou juste l'ID de la vidéo
                    </Text>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="pricetag" size={14} color="#374151" /> Catégorie
                    </Text>
                    <TextInput
                      placeholder="Ex: Formation, Événement..."
                      placeholderTextColor="#9CA3AF"
                      style={styles.modalInput}
                      value={newVideo.categorie}
                      onChangeText={(text) => setNewVideo({ ...newVideo, categorie: text })}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>
                      <Ionicons name="text" size={14} color="#374151" /> Description
                    </Text>
                    <TextInput
                      placeholder="Décrivez brièvement la vidéo..."
                      placeholderTextColor="#9CA3AF"
                      style={[styles.modalInput, styles.textArea]}
                      value={newVideo.description}
                      onChangeText={(text) => setNewVideo({ ...newVideo, description: text })}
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
                      ((!newVideo.titre || !newVideo.youtube_url) || isSubmitting) && styles.modalSubmitBtnDisabled
                    ]}
                    onPress={handleAddVideo}
                    disabled={!newVideo.titre || !newVideo.youtube_url || isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <>
                        <Ionicons name="add-circle" size={20} color="#fff" />
                        <Text style={styles.modalSubmitText}>Ajouter</Text>
                      </>
                    )}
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
  videoListItem: {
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
  thumbnailContainer: {
    position: "relative",
    marginRight: 12
  },
  videoListImage: {
    width: 120,
    height: 68,
    borderRadius: 8,
    backgroundColor: "#F3F4F6"
  },
  playOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 8
  },
  durationBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.8)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  durationText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600"
  },
  videoListInfo: {
    flex: 1
  },
  videoListTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4
  },
  videoListDescription: {
    fontSize: 13,
    color: "#6B7280",
    marginBottom: 8
  },
  videoListFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  categorieBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#D1FAE5",
    gap: 4
  },
  categorieText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#059669"
  },
  vuesBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  vuesText: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500"
  },

  // GRILLE
  gridContent: {
    paddingHorizontal: 16
  },
  videoGridItem: {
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
  videoGridImageContainer: {
    position: "relative",
    width: "100%",
    height: 110,
    backgroundColor: "#F3F4F6"
  },
  videoGridImage: {
    width: "100%",
    height: "100%"
  },
  videoGridInfo: {
    padding: 12
  },
  videoGridTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 6,
    lineHeight: 16
  },
  videoGridFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  videoGridVues: {
    fontSize: 11,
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
  inputHint: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 6,
    fontStyle: "italic"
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