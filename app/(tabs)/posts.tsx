import { uploadToCloudinary } from "@/lib/cloudinary";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

const API_BASE_URL = "https://sogetrag.com/api/aeemci_posts.php";

export default function PostsListScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [userMatricule, setUserMatricule] = useState("");
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newPostContent, setNewPostContent] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (!userMatricule) return;

    // Charger immédiatement
    loadPosts();

    // Auto-refresh toutes les 10 secondes
    const interval = setInterval(() => {
      if (isMounted) {
        loadPosts();
      }
    }, 10000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userMatricule]);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem("USER_LOGGED");
      if (userData) {
        const parsed = JSON.parse(userData);
        setUser(parsed.infos);
        setUserMatricule(parsed.infos?.matricule_gen || "");
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const loadPosts = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_posts&matricule_user=${userMatricule}&_=${Date.now()}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });
      const data = await response.json();

      if (data.success) {
        setPosts(data.data || []);
      } else {
        Alert.alert("Erreur", data.error || "Impossible de charger les posts");
      }
    } catch (error) {
      console.error("Error loading posts:", error);
      Alert.alert("Erreur", "Erreur de connexion au serveur");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadPosts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userMatricule]);

  const toggleLike = async (postId: number) => {
    if (!userMatricule) {
      Alert.alert("Erreur", "Vous devez être connecté");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}?action=toggle_like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_id: postId,
          matricule_user: userMatricule
        })
      });

      const data = await response.json();

      if (data.success) {
        setPosts(posts.map(post =>
          post.id === postId
            ? { ...post, is_liked: data.is_liked, likes_count: data.likes_count }
            : post
        ));
      }
    } catch (error) {
      console.error("Error toggling like:", error);
    }
  };

  const pickImageFromCamera = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();

    if (permissionResult.granted === false) {
      Alert.alert("Permission requise", "Vous devez autoriser l'accès à la caméra");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const pickImageFromGallery = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permissionResult.granted === false) {
      Alert.alert("Permission requise", "Vous devez autoriser l'accès à la galerie");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const showImagePicker = () => {
    Alert.alert(
      "Ajouter une image",
      "Choisissez une source",
      [
        { text: "Caméra", onPress: pickImageFromCamera },
        { text: "Galerie", onPress: pickImageFromGallery },
        { text: "Annuler", style: "cancel" }
      ]
    );
  };

  const handleCreatePost = async () => {
    if (!newPostContent.trim()) {
      Alert.alert('Attention', 'Veuillez ajouter du contenu');
      return;
    }

    if (!userMatricule) {
      Alert.alert("Erreur", "Vous devez être connecté");
      return;
    }

    setUploading(true);

    try {
      let cloudinaryUrl = null;

      // Upload de l'image vers Cloudinary si présente
      if (imageUri) {
        cloudinaryUrl = await uploadToCloudinary(imageUri, "image");
        if (!cloudinaryUrl) {
          Alert.alert("Erreur", "Impossible d'uploader l'image");
          setUploading(false);
          return;
        }
      }

      // Créer le post
      const response = await fetch(`${API_BASE_URL}?action=create_post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matricule_auteur: userMatricule,
          contenu: newPostContent.trim(),
          image_url: cloudinaryUrl
        })
      });

      const data = await response.json();

      if (data.success) {
        Alert.alert("Succès", "Post créé avec succès !");
        setModalVisible(false);
        setNewPostContent("");
        setImageUri(null);
        loadPosts(); // Recharger la liste
      } else {
        Alert.alert("Erreur", data.error || "Impossible de créer le post");
      }
    } catch (error) {
      console.error("Error creating post:", error);
      Alert.alert("Erreur", "Erreur de connexion au serveur");
    } finally {
      setUploading(false);
    }
  };

  const openPost = (post: any) => {
    router.push(`/posts/${post.id}`);
  };

  const stats = {
    total: posts.length,
    totalLikes: posts.reduce((sum, p) => sum + (p.likes_count || 0), 0),
    totalComments: posts.reduce((sum, p) => sum + (p.comments_count || 0), 0)
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `${diffMins}min`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays === 1) return "Hier";
    if (diffDays < 7) return `${diffDays}j`;
    return date.toLocaleDateString("fr-FR");
  };

  const renderSkeleton = () => (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonHeader}>
        <View style={styles.skeletonAvatar} />
        <View style={{ flex: 1 }}>
          <View style={[styles.skeletonLine, { width: '60%', height: 16 }]} />
          <View style={[styles.skeletonLine, { width: '40%', height: 12, marginTop: 8 }]} />
        </View>
      </View>
      <View style={[styles.skeletonLine, { height: 14, marginTop: 12 }]} />
      <View style={[styles.skeletonLine, { height: 14, width: '80%', marginTop: 6 }]} />
      <View style={styles.skeletonImage} />
    </View>
  );

  const renderItem = ({ item }) => (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <Image source={{ uri: item.photo_membre || "https://via.placeholder.com/48" }} style={styles.avatar} />
        <View style={{ flex: 1 }}>
          <Text style={styles.author}>{item.auteur_nom_complet}</Text>
          <Text style={styles.city}>
            {item.region || "AEEMCI"} • {formatDate(item.created_at)}
          </Text>
        </View>
        <TouchableOpacity style={styles.postMenuBtn}>
          <Ionicons name="ellipsis-vertical" size={20} color="#9CA3AF" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => openPost(item)}
        activeOpacity={0.95}
      >
        <Text style={styles.content}>{item.contenu}</Text>

        {item.image_url && (
          <Image
            source={{ uri: item.image_url }}
            style={styles.postImage}
            contentFit="cover"
          />
        )}
      </TouchableOpacity>

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Ionicons name="heart" size={14} color="#EF4444" />
          <Text style={styles.statsText}>{item.likes_count || 0}</Text>
        </View>
        <Text style={styles.statsText}>
          {item.comments_count || 0} commentaire{(item.comments_count || 0) > 1 ? 's' : ''}
        </Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.postFooter}>
        <TouchableOpacity
          onPress={() => toggleLike(item.id)}
          style={styles.footerBtn}
        >
          <Ionicons
            name={item.is_liked ? "heart" : "heart-outline"}
            size={20}
            color={item.is_liked ? "#EF4444" : "#6B7280"}
          />
          <Text style={[styles.footerText, item.is_liked && styles.likedText]}>
            J&apos;aime
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.footerBtn}
          onPress={() => openPost(item)}
        >
          <Ionicons name="chatbubble-outline" size={20} color="#6B7280" />
          <Text style={styles.footerText}>Commenter</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.footerBtn}>
          <Ionicons name="share-social" size={20} color="#6B7280" />
          <Text style={styles.footerText}>Partager</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#047857" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#047857" />

      {/* HEADER */}
      <View style={styles.headerContainer}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Actualités</Text>
            <TouchableOpacity
              style={styles.headerIconBtn}
              onPress={() => setDropdownVisible(!dropdownVisible)}
            >
              <Ionicons name="ellipsis-vertical" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Stats rapides */}
          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Ionicons name="document-text-outline" size={20} color="#fff" />
              <Text style={styles.statValue}>{stats.total}</Text>
              <Text style={styles.statLabel}>Posts</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="heart" size={20} color="#EF4444" />
              <Text style={styles.statValue}>{stats.totalLikes}</Text>
              <Text style={styles.statLabel}>J'aime</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="chatbubble-outline" size={20} color="#10B981" />
              <Text style={styles.statValue}>{stats.totalComments}</Text>
              <Text style={styles.statLabel}>Commentaires</Text>
            </View>
          </View>
        </View>
      </View>

      {/* DROPDOWN MENU */}
      {dropdownVisible && (
        <>
          <TouchableOpacity
            style={styles.dropdownOverlay}
            activeOpacity={1}
            onPress={() => setDropdownVisible(false)}
          />
          <View style={styles.dropdown}>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={() => {
                setModalVisible(true);
                setDropdownVisible(false);
              }}
            >
              <Ionicons name="add-circle-outline" size={20} color="#047857" />
              <Text style={styles.dropdownText}>Créer un post</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* LISTE DES POSTS */}
      {loading ? (
        <FlatList
          data={[1, 2, 3]}
          keyExtractor={(item) => String(item)}
          renderItem={renderSkeleton}
          contentContainerStyle={styles.listContent}
        />
      ) : posts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Aucun post trouvé</Text>
          <Text style={styles.emptyText}>
            Soyez le premier à publier !
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add-circle-outline" size={20} color="#fff" />
            <Text style={styles.emptyBtnText}>Créer un post</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#047857"]}
            />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* MODAL CRÉATION POST */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => !uploading && setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Créer un post</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                disabled={uploading}
              >
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalUserInfo}>
              <Image
                source={{ uri: user.photo_membre || "https://via.placeholder.com/40" }}
                style={styles.modalAvatar}
              />
              <View>
                <Text style={styles.modalUserName}>
                  {user.prenom} {user.nom}
                </Text>
                <Text style={styles.modalUserCity}>{user.region || "AEEMCI"}</Text>
              </View>
            </View>

            <TextInput
              style={styles.textarea}
              multiline
              numberOfLines={6}
              value={newPostContent}
              onChangeText={setNewPostContent}
              placeholder="Quoi de neuf ?"
              placeholderTextColor="#9CA3AF"
              editable={!uploading}
            />

            {imageUri && (
              <View style={styles.imagePreviewContainer}>
                <Image
                  source={{ uri: imageUri }}
                  style={styles.imagePreview}
                  contentFit="cover"
                />
                <TouchableOpacity
                  style={styles.removeImageBtn}
                  onPress={() => setImageUri(null)}
                  disabled={uploading}
                >
                  <Ionicons name="close-circle" size={30} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={styles.addImageBtn}
              onPress={showImagePicker}
              disabled={uploading}
            >
              <Ionicons name="image-outline" size={24} color="#047857" />
              <Text style={styles.addImageText}>
                {imageUri ? "Changer l'image" : "Ajouter une image"}
              </Text>
            </TouchableOpacity>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={uploading}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSubmitBtn,
                  (!newPostContent.trim() || uploading) && styles.modalSubmitBtnDisabled
                ]}
                onPress={handleCreatePost}
                disabled={!newPostContent.trim() || uploading}
              >
                {uploading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="add-circle-outline" size={20} color="#fff" />
                    <Text style={styles.modalSubmitText}>Publier</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB"
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F9FAFB"
  },

  // HEADER
  headerContainer: {
    backgroundColor: "#047857"
  },
  header: {
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 20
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
    borderRadius: 16
  },
  statBox: {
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

  // SKELETON
  skeletonCard: {
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginTop: 12,
    padding: 16,
    borderRadius: 16,
    elevation: 2
  },
  skeletonHeader: {
    flexDirection: "row",
    alignItems: "center"
  },
  skeletonAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E5E7EB",
    marginRight: 12
  },
  skeletonLine: {
    backgroundColor: "#E5E7EB",
    borderRadius: 4
  },
  skeletonImage: {
    width: "100%",
    height: 200,
    backgroundColor: "#E5E7EB",
    borderRadius: 12,
    marginTop: 12
  },

  // EMPTY STATE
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
    lineHeight: 22,
    marginBottom: 24
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#047857",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12
  },
  emptyBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15
  },

  // POSTS
  listContent: {
    paddingTop: 12,
    paddingBottom: 20
  },
  postCard: {
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 16,
    padding: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    backgroundColor: "#F3F4F6"
  },
  author: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#111827"
  },
  city: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2
  },
  postMenuBtn: {
    padding: 4
  },
  content: {
    fontSize: 15,
    color: "#374151",
    lineHeight: 22,
    marginBottom: 12
  },
  postImage: {
    width: "100%",
    height: 250,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#F3F4F6"
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  statsText: {
    fontSize: 13,
    color: "#6B7280"
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 8
  },
  postFooter: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 4
  },
  footerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  footerText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280"
  },
  likedText: {
    color: "#EF4444"
  },

  // MODAL CRÉATION
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end"
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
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
  modalUserInfo: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    paddingBottom: 16
  },
  modalAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
    backgroundColor: "#F3F4F6"
  },
  modalUserName: {
    fontWeight: "bold",
    fontSize: 15,
    color: "#111827"
  },
  modalUserCity: {
    color: "#6B7280",
    fontSize: 13,
    marginTop: 2
  },
  textarea: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#F9FAFB",
    minHeight: 120,
    textAlignVertical: "top",
    marginHorizontal: 20,
    marginBottom: 16
  },
  imagePreviewContainer: {
    position: "relative",
    marginHorizontal: 20,
    marginBottom: 16
  },
  imagePreview: {
    width: "100%",
    height: 220,
    borderRadius: 16,
    backgroundColor: "#F3F4F6"
  },
  removeImageBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 20,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center"
  },
  addImageBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    marginHorizontal: 20,
    borderWidth: 1.5,
    borderColor: "#047857",
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: "#F0FDF4"
  },
  addImageText: {
    marginLeft: 10,
    color: "#047857",
    fontWeight: "600",
    fontSize: 15
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6"
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6"
  },
  modalCancelText: {
    color: "#374151",
    fontWeight: "600",
    fontSize: 15
  },
  modalSubmitBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#047857",
    elevation: 3,
    shadowColor: "#047857",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4
  },
  modalSubmitText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 15
  },
  modalSubmitBtnDisabled: {
    opacity: 0.5,
    elevation: 0,
    shadowOpacity: 0
  }
});
