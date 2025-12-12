import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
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
import { WebView } from "react-native-webview";

// Types
interface Comment {
  id: number;
  userId: number;
  userName: string;
  userPhoto: string;
  secretariat: string;
  message: string;
  createdAt: string;
  likes: number;
  isLiked: boolean;
}

interface Video {
  id: number;
  titre: string;
  description: string;
  youtube_url: string;
  categorie: string;
  vues: number;
  duree: string;
  uploadedBy: string;
  uploadedAt: string;
}

// Fonction pour extraire l'ID YouTube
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

export default function VideoPlayerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [video, setVideo] = useState<Video | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [showAllDescription, setShowAllDescription] = useState(false);
  const commentInputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadVideoData();
    loadComments();
  }, [params.id]);

  const loadVideoData = async () => {
    try {
      // Mock data - remplacez par votre API
      const mockVideo: Video = {
        id: Number(params.id) || 1,
        titre: params.titre as string || "Introduction à l'Islam",
        description: "Une introduction complète aux piliers de l'Islam et aux fondements de la foi musulmane. Cette vidéo couvre les cinq piliers: la profession de foi (Shahada), la prière (Salat), l'aumône (Zakat), le jeûne du Ramadan (Sawm), et le pèlerinage à La Mecque (Hajj). Nous explorons également l'importance de ces pratiques dans la vie quotidienne des musulmans.",
        youtube_url: params.youtube_url as string || "dQw4w9WgXcQ",
        categorie: params.categorie as string || "Formation",
        vues: Number(params.vues) || 1234,
        duree: params.duree as string || "15:30",
        uploadedBy: "Admin AEEMCI",
        uploadedAt: "2024-11-15"
      };
      
      setVideo(mockVideo);
    } catch (error) {
      console.error("Error loading video:", error);
      Alert.alert("Erreur", "Impossible de charger la vidéo");
    } finally {
      setLoading(false);
    }
  };

  const loadComments = async () => {
    try {
      // Mock data - remplacez par votre API
      const mockComments: Comment[] = [
        {
          id: 1,
          userId: 1,
          userName: "Aminata Touré",
          userPhoto: "https://i.pravatar.cc/150?img=1",
          secretariat: "Secrétariat Femmes",
          message: "Très instructif ! Merci pour cette vidéo, elle m'a beaucoup aidée à comprendre les bases.",
          createdAt: "2024-11-20T10:30:00",
          likes: 12,
          isLiked: false
        },
        {
          id: 2,
          userId: 2,
          userName: "Moussa Koné",
          userPhoto: "https://i.pravatar.cc/150?img=2",
          secretariat: "Secrétariat Jeunesse",
          message: "MashAllah, excellente présentation. Les explications sont claires et accessibles.",
          createdAt: "2024-11-20T14:15:00",
          likes: 8,
          isLiked: true
        },
        {
          id: 3,
          userId: 3,
          userName: "Fatima Diallo",
          userPhoto: "https://i.pravatar.cc/150?img=3",
          secretariat: "Secrétariat Éducation",
          message: "Pouvez-vous faire plus de vidéos sur ce sujet ? C'est vraiment bien expliqué !",
          createdAt: "2024-11-21T09:00:00",
          likes: 5,
          isLiked: false
        }
      ];
      
      setComments(mockComments);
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

    setIsSubmitting(true);
    try {
      // Simuler l'ajout d'un commentaire
      const newComment: Comment = {
        id: comments.length + 1,
        userId: 999,
        userName: "Vous",
        userPhoto: "https://i.pravatar.cc/150?img=20",
        secretariat: "Secrétariat Général",
        message: commentText,
        createdAt: new Date().toISOString(),
        likes: 0,
        isLiked: false
      };

      setComments([newComment, ...comments]);
      setCommentText("");
      commentInputRef.current?.blur();
      
      Alert.alert("Succès", "Commentaire ajouté avec succès !");
    } catch (error) {
      console.error("Error submitting comment:", error);
      Alert.alert("Erreur", "Impossible d'ajouter le commentaire");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLikeComment = (commentId: number) => {
    setComments(comments.map(comment => {
      if (comment.id === commentId) {
        return {
          ...comment,
          isLiked: !comment.isLiked,
          likes: comment.isLiked ? comment.likes - 1 : comment.likes + 1
        };
      }
      return comment;
    }));
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;
    
    return date.toLocaleDateString("fr-FR", { 
      day: "numeric", 
      month: "short", 
      year: "numeric" 
    });
  };

  const renderComment = ({ item }: { item: Comment }) => (
    <View style={styles.commentItem}>
      <Image source={{ uri: item.userPhoto }} style={styles.commentAvatar} />
      
      <View style={styles.commentContent}>
        <View style={styles.commentHeader}>
          <View style={styles.commentUserInfo}>
            <Text style={styles.commentUserName}>{item.userName}</Text>
            <View style={styles.commentBadge}>
              <Text style={styles.commentBadgeText}>{item.secretariat}</Text>
            </View>
          </View>
          <Text style={styles.commentDate}>{formatDate(item.createdAt)}</Text>
        </View>
        
        <Text style={styles.commentMessage}>{item.message}</Text>
        
        <View style={styles.commentFooter}>
          <TouchableOpacity 
            style={styles.likeButton}
            onPress={() => handleLikeComment(item.id)}
          >
            <Ionicons 
              name={item.isLiked ? "heart" : "heart-outline"} 
              size={18} 
              color={item.isLiked ? "#EF4444" : "#6B7280"} 
            />
            <Text style={[
              styles.likeCount,
              item.isLiked && styles.likeCountActive
            ]}>
              {item.likes}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.replyButton}>
            <Ionicons name="chatbubble-outline" size={16} color="#6B7280" />
            <Text style={styles.replyText}>Répondre</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  if (loading || !video) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Chargement de la vidéo...</Text>
      </View>
    );
  }

  const videoId = extractYouTubeId(video.youtube_url);
  const embedUrl = `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`;

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        
        <View style={styles.headerActions}>
          <TouchableOpacity 
            style={styles.headerIconBtn}
            onPress={() => setIsFavorite(!isFavorite)}
          >
            <Ionicons 
              name={isFavorite ? "heart" : "heart-outline"} 
              size={24} 
              color={isFavorite ? "#EF4444" : "#fff"} 
            />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.headerIconBtn}>
            <Ionicons name="share-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Lecteur vidéo */}
        <View style={styles.videoContainer}>
          <WebView
            style={styles.webView}
            source={{ uri: embedUrl }}
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
          />
        </View>

        {/* Informations vidéo */}
        <View style={styles.videoInfo}>
          <View style={styles.categoryBadge}>
            <Ionicons name="pricetag" size={14} color="#059669" />
            <Text style={styles.categoryText}>{video.categorie}</Text>
          </View>
          
          <Text style={styles.videoTitle}>{video.titre}</Text>
          
          <View style={styles.videoMeta}>
            <View style={styles.metaItem}>
              <Ionicons name="eye" size={16} color="#6B7280" />
              <Text style={styles.metaText}>{video.vues} vues</Text>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.metaItem}>
              <Ionicons name="time" size={16} color="#6B7280" />
              <Text style={styles.metaText}>{video.duree}</Text>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.metaItem}>
              <Ionicons name="calendar" size={16} color="#6B7280" />
              <Text style={styles.metaText}>
                {new Date(video.uploadedAt).toLocaleDateString("fr-FR")}
              </Text>
            </View>
          </View>

          {/* Description */}
          <View style={styles.descriptionContainer}>
            <Text 
              style={styles.descriptionText}
              numberOfLines={showAllDescription ? undefined : 3}
            >
              {video.description}
            </Text>
            {video.description.length > 150 && (
              <TouchableOpacity 
                onPress={() => setShowAllDescription(!showAllDescription)}
                style={styles.showMoreBtn}
              >
                <Text style={styles.showMoreText}>
                  {showAllDescription ? "Voir moins" : "Voir plus"}
                </Text>
                <Ionicons 
                  name={showAllDescription ? "chevron-up" : "chevron-down"} 
                  size={16} 
                  color="#059669" 
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Uploadé par */}
          <View style={styles.uploaderInfo}>
            <View style={styles.uploaderAvatar}>
              <Ionicons name="person" size={24} color="#059669" />
            </View>
            <View style={styles.uploaderDetails}>
              <Text style={styles.uploaderName}>{video.uploadedBy}</Text>
              <Text style={styles.uploaderDate}>
                Publié le {new Date(video.uploadedAt).toLocaleDateString("fr-FR")}
              </Text>
            </View>
          </View>
        </View>

        {/* Section commentaires */}
        <View style={styles.commentsSection}>
          <View style={styles.commentsSectionHeader}>
            <Text style={styles.commentsTitle}>
              Commentaires ({comments.length})
            </Text>
            <TouchableOpacity style={styles.sortButton}>
              <Ionicons name="swap-vertical" size={18} color="#6B7280" />
              <Text style={styles.sortText}>Récents</Text>
            </TouchableOpacity>
          </View>

          {/* Zone d'ajout de commentaire */}
          <View style={styles.addCommentContainer}>
            <Image 
              source={{ uri: "https://i.pravatar.cc/150?img=20" }} 
              style={styles.currentUserAvatar} 
            />
            <View style={styles.commentInputContainer}>
              <TextInput
                ref={commentInputRef}
                style={styles.commentInput}
                placeholder="Ajouter un commentaire..."
                placeholderTextColor="#9CA3AF"
                value={commentText}
                onChangeText={setCommentText}
                multiline
                maxLength={500}
              />
              {commentText.trim().length > 0 && (
                <TouchableOpacity 
                  style={styles.sendButton}
                  onPress={handleSubmitComment}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="send" size={20} color="#fff" />
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Liste des commentaires */}
          {loadingComments ? (
            <View style={styles.loadingCommentsContainer}>
              <ActivityIndicator size="small" color="#059669" />
              <Text style={styles.loadingCommentsText}>Chargement des commentaires...</Text>
            </View>
          ) : comments.length === 0 ? (
            <View style={styles.noCommentsContainer}>
              <Ionicons name="chatbubbles-outline" size={48} color="#D1D5DB" />
              <Text style={styles.noCommentsText}>Aucun commentaire pour le moment</Text>
              <Text style={styles.noCommentsSubtext}>Soyez le premier à commenter !</Text>
            </View>
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderComment}
              scrollEnabled={false}
              contentContainerStyle={styles.commentsList}
            />
          )}
        </View>
      </ScrollView>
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
  loadingText: {
    marginTop: 16,
    fontSize: 15,
    color: "#6B7280"
  },

  // HEADER
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: "rgba(0,0,0,0.5)",
    zIndex: 10
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center"
  },
  headerActions: {
    flexDirection: "row",
    gap: 12
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center"
  },

  // VIDEO PLAYER
  scrollView: {
    flex: 1
  },
  videoContainer: {
    width: "100%",
    height: 240,
    backgroundColor: "#000"
  },
  webView: {
    flex: 1
  },

  // VIDEO INFO
  videoInfo: {
    backgroundColor: "#fff",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6"
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#ECFDF5",
    gap: 6,
    marginBottom: 12
  },
  categoryText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#059669"
  },
  videoTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 12,
    lineHeight: 28
  },
  videoMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  metaText: {
    fontSize: 13,
    color: "#6B7280"
  },
  metaDivider: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D5DB",
    marginHorizontal: 12
  },

  // DESCRIPTION
  descriptionContainer: {
    backgroundColor: "#F9FAFB",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16
  },
  descriptionText: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20
  },
  showMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 4
  },
  showMoreText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#059669"
  },

  // UPLOADER
  uploaderInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  uploaderAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#ECFDF5",
    alignItems: "center",
    justifyContent: "center"
  },
  uploaderDetails: {
    flex: 1
  },
  uploaderName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2
  },
  uploaderDate: {
    fontSize: 13,
    color: "#6B7280"
  },

  // COMMENTS SECTION
  commentsSection: {
    backgroundColor: "#fff",
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 32
  },
  commentsSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827"
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#F9FAFB"
  },
  sortText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500"
  },

  // ADD COMMENT
  addCommentContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6"
  },
  currentUserAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6"
  },
  commentInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8
  },
  commentInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    color: "#111827",
    backgroundColor: "#F9FAFB"
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4
  },

  // COMMENTS LIST
  commentsList: {
    gap: 16
  },
  loadingCommentsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    gap: 12
  },
  loadingCommentsText: {
    fontSize: 14,
    color: "#6B7280"
  },
  noCommentsContainer: {
    alignItems: "center",
    paddingVertical: 48
  },
  noCommentsText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginTop: 12,
    marginBottom: 4
  },
  noCommentsSubtext: {
    fontSize: 14,
    color: "#9CA3AF"
  },

  // COMMENT ITEM
  commentItem: {
    flexDirection: "row",
    gap: 12
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F3F4F6"
  },
  commentContent: {
    flex: 1
  },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 6
  },
  commentUserInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1
  },
  commentUserName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827"
  },
  commentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "#DBEAFE"
  },
  commentBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#1E40AF"
  },
  commentDate: {
    fontSize: 12,
    color: "#9CA3AF"
  },
  commentMessage: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
    marginBottom: 8
  },
  commentFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16
  },
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4
  },
  likeCount: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500"
  },
  likeCountActive: {
    color: "#EF4444"
  },
  replyButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4
  },
  replyText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500"
  }
});