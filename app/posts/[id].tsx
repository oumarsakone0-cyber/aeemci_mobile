import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

const API_BASE_URL = "https://sogetrag.com/api/aeemci_posts.php";

export default function PostDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [post, setPost] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [userMatricule, setUserMatricule] = useState("");
  const commentInputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (!userMatricule) return;

    // Charger immédiatement
    loadPostData();
    loadComments();

    // Auto-refresh toutes les 10 secondes
    const interval = setInterval(() => {
      if (isMounted) {
        loadPostData();
        loadComments();
      }
    }, 10000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, userMatricule]);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem("USER_LOGGED");
      if (userData) {
        const parsed = JSON.parse(userData);
        setUserMatricule(parsed.infos?.matricule_gen || "");
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const loadPostData = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_post_details&post_id=${params.id}&matricule_user=${userMatricule}&_=${Date.now()}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setPost(data.data);
      } else {
        Alert.alert("Erreur", data.error || "Impossible de charger le post");
      }
    } catch (error) {
      console.error("Error loading post:", error);
      Alert.alert("Erreur", "Erreur de connexion au serveur");
    } finally {
      setLoading(false);
    }
  };

  const loadComments = async () => {
    try {
      const url = `${API_BASE_URL}?action=get_comments&post_id=${params.id}&_=${Date.now()}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setComments(data.data || []);
      }
    } catch (error) {
      console.error("Error loading comments:", error);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!commentText.trim()) {
      Alert.alert("Attention", "Veuillez écrire un commentaire");
      return;
    }

    if (!userMatricule) {
      Alert.alert("Erreur", "Vous devez être connecté pour commenter");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}?action=add_comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_id: params.id,
          matricule_auteur: userMatricule,
          contenu: commentText.trim()
        })
      });

      const data = await response.json();

      if (data.success) {
        setCommentText("");
        commentInputRef.current?.blur();
        loadComments(); // Recharger les commentaires
        // Mettre à jour le compteur de commentaires
        if (post) {
          setPost({ ...post, comments_count: (post.comments_count || 0) + 1 });
        }
      } else {
        Alert.alert("Erreur", data.error || "Impossible d'ajouter le commentaire");
      }
    } catch (error) {
      console.error("Error submitting comment:", error);
      Alert.alert("Erreur", "Erreur de connexion au serveur");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleLike = async () => {
    if (!userMatricule) {
      Alert.alert("Erreur", "Vous devez être connecté");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}?action=toggle_like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_id: params.id,
          matricule_user: userMatricule
        })
      });

      const data = await response.json();

      if (data.success) {
        setPost({
          ...post,
          is_liked: data.is_liked,
          likes_count: data.likes_count
        });
      }
    } catch (error) {
      console.error("Error toggling like:", error);
    }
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

  const renderComment = ({ item }: { item: any }) => (
    <View style={styles.commentCard}>
      <Image
        source={{ uri: item.photo_membre || "https://via.placeholder.com/40" }}
        style={styles.commentAvatar}
      />
      <View style={styles.commentContent}>
        <View style={styles.commentHeader}>
          <Text style={styles.commentAuthor}>{item.auteur_nom_complet}</Text>
          <Text style={styles.commentTime}>{formatDate(item.created_at)}</Text>
        </View>
        <Text style={styles.commentText}>{item.contenu}</Text>
      </View>
    </View>
  );

  if (loading || !post) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#047857" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    >
      <StatusBar barStyle="light-content" backgroundColor="#047857" />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Publication</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* CONTENU */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Post */}
        <View style={styles.postCard}>
          <View style={styles.postHeader}>
            <Image
              source={{ uri: post.photo_membre || "https://via.placeholder.com/48" }}
              style={styles.avatar}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.author}>{post.auteur_nom_complet}</Text>
              <Text style={styles.city}>
                {post.region || "AEEMCI"} • {formatDate(post.created_at)}
              </Text>
            </View>
          </View>

          <Text style={styles.content}>{post.contenu}</Text>

          {post.image_url && (
            <Image
              source={{ uri: post.image_url }}
              style={styles.postImage}
              contentFit="cover"
            />
          )}

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="heart" size={14} color="#EF4444" />
              <Text style={styles.statsText}>{post.likes_count || 0}</Text>
            </View>
            <Text style={styles.statsText}>
              {post.comments_count || 0} commentaire{(post.comments_count || 0) > 1 ? 's' : ''}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.postFooter}>
            <TouchableOpacity
              onPress={handleToggleLike}
              style={styles.footerBtn}
            >
              <Ionicons
                name={post.is_liked ? "heart" : "heart-outline"}
                size={20}
                color={post.is_liked ? "#EF4444" : "#6B7280"}
              />
              <Text style={[styles.footerText, post.is_liked && styles.likedText]}>
                J&apos;aime
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.footerBtn}
              onPress={() => commentInputRef.current?.focus()}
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

        {/* Section Commentaires */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>
            Commentaires ({post.comments_count || 0})
          </Text>

          {loadingComments ? (
            <ActivityIndicator size="small" color="#047857" style={{ marginTop: 20 }} />
          ) : comments.length === 0 ? (
            <View style={styles.emptyComments}>
              <Ionicons name="chatbubble-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyCommentsText}>
                Aucun commentaire pour le moment
              </Text>
              <Text style={styles.emptyCommentsSubtext}>
                Soyez le premier à commenter !
              </Text>
            </View>
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderComment}
              scrollEnabled={false}
            />
          )}
        </View>
      </ScrollView>

      {/* Champ de commentaire fixe en bas */}
      <View style={styles.commentInputContainer}>
        <TextInput
          ref={commentInputRef}
          style={styles.commentInput}
          placeholder="Écrire un commentaire..."
          placeholderTextColor="#9CA3AF"
          value={commentText}
          onChangeText={setCommentText}
          multiline
          maxLength={500}
          editable={!isSubmitting}
        />
        <TouchableOpacity
          style={[
            styles.sendBtn,
            (!commentText.trim() || isSubmitting) && styles.sendBtnDisabled
          ]}
          onPress={handleSubmitComment}
          disabled={!commentText.trim() || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="send" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 16,
    backgroundColor: "#047857"
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center"
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff"
  },

  // CONTENT
  scrollView: {
    flex: 1
  },

  // POST
  postCard: {
    backgroundColor: "#fff",
    padding: 16,
    marginBottom: 8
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
  content: {
    fontSize: 15,
    color: "#374151",
    lineHeight: 22,
    marginBottom: 12
  },
  postImage: {
    width: "100%",
    height: 300,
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

  // COMMENTS
  commentsSection: {
    backgroundColor: "#fff",
    padding: 16,
    minHeight: 200
  },
  commentsTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 16
  },
  emptyComments: {
    alignItems: "center",
    paddingVertical: 40
  },
  emptyCommentsText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
    marginTop: 12
  },
  emptyCommentsSubtext: {
    fontSize: 14,
    color: "#9CA3AF",
    marginTop: 4
  },
  commentCard: {
    flexDirection: "row",
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6"
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
    backgroundColor: "#F3F4F6"
  },
  commentContent: {
    flex: 1
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#111827"
  },
  commentTime: {
    fontSize: 12,
    color: "#9CA3AF"
  },
  commentText: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20
  },

  // INPUT
  commentInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    gap: 12,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4
  },
  commentInput: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111827",
    maxHeight: 100
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#047857",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
    shadowColor: "#047857",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4
  },
  sendBtnDisabled: {
    opacity: 0.5,
    elevation: 0,
    shadowOpacity: 0
  }
});
