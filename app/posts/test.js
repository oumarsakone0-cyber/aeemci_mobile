import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

export const unstable_settings = { headerShown: false };

export default function PostDetailScreen() {
  const params = useLocalSearchParams();
  const { id, author, city, avatar, content, time, image, likes, comments } = params;

  const [user, setUser] = useState(null);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(Number(likes) || 0);
  const [commentList, setCommentList] = useState([
    {
      id: '1',
      author: 'Sophie Martin',
      avatar: 'https://randomuser.me/api/portraits/women/65.jpg',
      content: 'Super intéressant ! Merci pour le partage 👍',
      time: '1h'
    },
    {
      id: '2',
      author: 'Ahmed Touré',
      avatar: 'https://randomuser.me/api/portraits/men/75.jpg',
      content: 'J\'adore cette initiative, continuez comme ça !',
      time: '30min'
    }
  ]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCommentInput, setShowCommentInput] = useState(false);

  useEffect(() => {
    fetchUser();
  }, []);

  const fetchUser = async () => {
    try {
      const json = await AsyncStorage.getItem("USER_LOGGED");
      if (json) {
        const data = JSON.parse(json);
        setUser(data.infos);
      }
    } catch (e) {
      console.log("Erreur récupération user :", e);
    }
  };

  const toggleLike = () => {
    setLiked(!liked);
    setLikeCount(liked ? likeCount - 1 : likeCount + 1);
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) {
      Alert.alert('Attention', 'Veuillez écrire un commentaire');
      return;
    }

    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 500));

    const comment = {
      id: String(Date.now()),
      author: user?.name || 'Utilisateur',
      avatar: user?.photo_membre || 'https://randomuser.me/api/portraits/men/32.jpg',
      content: newComment.trim(),
      time: 'À l\'instant'
    };

    setCommentList([comment, ...commentList]);
    setNewComment('');
    setLoading(false);
    setShowCommentInput(false);
    Keyboard.dismiss();
  };

  const handleShare = () => {
    Alert.alert(
      'Partager',
      'Fonctionnalité de partage à venir',
      [{ text: 'OK' }]
    );
  };

  const renderComment = ({ item }) => (
    <View style={styles.commentCard}>
      <Image source={{ uri: item.avatar }} style={styles.commentAvatar} />
      <View style={styles.commentContent}>
        <View style={styles.commentHeader}>
          <ThemedText style={styles.commentAuthor}>{item.author}</ThemedText>
          <ThemedText style={styles.commentTime}>{item.time}</ThemedText>
        </View>
        <ThemedText style={styles.commentText}>{item.content}</ThemedText>
      </View>
    </View>
  );

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#075E54" />
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <ThemedView style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <ThemedText style={styles.headerTitle}>Détail du post</ThemedText>
            <TouchableOpacity onPress={handleShare} style={styles.shareButton}>
              <Ionicons name="share-social" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView 
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
          >
            {/* Post principal */}
            <View style={styles.postCard}>
              {/* En-tête du post */}
              <View style={styles.postHeader}>
                <Image source={{ uri: avatar }} style={styles.avatar} />
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.author}>{author}</ThemedText>
                  <View style={styles.locationRow}>
                    <Ionicons name="location" size={12} color="#6B7280" />
                    <ThemedText style={styles.cityTime}>
                      {city} • {time}
                    </ThemedText>
                  </View>
                </View>
                <TouchableOpacity style={styles.menuButton}>
                  <Ionicons name="ellipsis-horizontal" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>

              {/* Contenu */}
              <ThemedText style={styles.postContent}>{content}</ThemedText>

              {/* Image */}
              {image && (
                <View style={styles.imageContainer}>
                  <Image 
                    source={{ uri: image }} 
                    style={styles.postImage}
                    contentFit="cover"
                    transition={200}
                  />
                </View>
              )}

              {/* Stats */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Ionicons name="heart" size={16} color="#EF4444" />
                  <ThemedText style={styles.statText}>{likeCount} j'aime</ThemedText>
                </View>
                <ThemedText style={styles.statText}>
                  {commentList.length} commentaire{commentList.length > 1 ? 's' : ''}
                </ThemedText>
              </View>

              <View style={styles.divider} />

              {/* Actions */}
              <View style={styles.actionsRow}>
                <TouchableOpacity onPress={toggleLike} style={styles.actionButton}>
                  <Ionicons 
                    name={liked ? "heart" : "heart-outline"} 
                    size={24} 
                    color={liked ? "#EF4444" : "#6B7280"} 
                  />
                  <ThemedText style={[styles.actionText, liked && styles.likedText]}>
                    J'aime
                  </ThemedText>
                </TouchableOpacity>
                
                <View style={styles.actionDivider} />
                
                <TouchableOpacity 
                  onPress={() => setShowCommentInput(true)} 
                  style={styles.actionButton}
                >
                  <Ionicons name="chatbubble-outline" size={22} color="#6B7280" />
                  <ThemedText style={styles.actionText}>Commenter</ThemedText>
                </TouchableOpacity>
                
                <View style={styles.actionDivider} />
                
                <TouchableOpacity onPress={handleShare} style={styles.actionButton}>
                  <Ionicons name="share-social-outline" size={22} color="#6B7280" />
                  <ThemedText style={styles.actionText}>Partager</ThemedText>
                </TouchableOpacity>
              </View>
            </View>

            {/* Section commentaires */}
            <View style={styles.commentsSection}>
              <View style={styles.commentsSectionHeader}>
                <Ionicons name="chatbubbles" size={22} color="#075E54" />
                <ThemedText style={styles.commentsSectionTitle}>
                  Commentaires ({commentList.length})
                </ThemedText>
              </View>

              {commentList.length === 0 ? (
                <View style={styles.emptyComments}>
                  <Ionicons name="chatbubble-outline" size={48} color="#D1D5DB" />
                  <ThemedText style={styles.emptyCommentsText}>
                    Aucun commentaire pour l'instant
                  </ThemedText>
                  <ThemedText style={styles.emptyCommentsSubtext}>
                    Soyez le premier à commenter !
                  </ThemedText>
                </View>
              ) : (
                <View>
                  {commentList.map((item) => (
                    <View key={item.id} style={styles.commentCard}>
                      <Image source={{ uri: item.avatar }} style={styles.commentAvatar} />
                      <View style={styles.commentContent}>
                        <View style={styles.commentHeader}>
                          <ThemedText style={styles.commentAuthor}>{item.author}</ThemedText>
                          <ThemedText style={styles.commentTime}>{item.time}</ThemedText>
                        </View>
                        <ThemedText style={styles.commentText}>{item.content}</ThemedText>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Espace supplémentaire pour éviter que le contenu soit caché par la zone de commentaire */}
            {showCommentInput && <View style={{ height: 140 }} />}
          </ScrollView>

          {/* Zone de saisie de commentaire - FIXÉE EN BAS */}
          {showCommentInput && (
            <View style={styles.commentInputContainer}>
              <Image 
                source={{ uri: user?.photo_membre || 'https://randomuser.me/api/portraits/men/32.jpg' }} 
                style={styles.commentInputAvatar}
              />
              <View style={styles.commentInputWrapper}>
                <TextInput
                  style={styles.commentInput}
                  placeholder="Écrivez un commentaire..."
                  placeholderTextColor="#9CA3AF"
                  value={newComment}
                  onChangeText={setNewComment}
                  multiline
                  maxLength={500}
                  autoFocus
                />
                <View style={styles.commentInputActions}>
                  <TouchableOpacity 
                    onPress={() => {
                      setShowCommentInput(false);
                      setNewComment('');
                      Keyboard.dismiss();
                    }}
                    style={styles.commentCancelBtn}
                  >
                    <ThemedText style={styles.commentCancelText}>Annuler</ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={handleAddComment}
                    style={[
                      styles.commentSubmitBtn,
                      (!newComment.trim() || loading) && styles.commentSubmitBtnDisabled
                    ]}
                    disabled={!newComment.trim() || loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Ionicons name="send" size={16} color="#fff" />
                        <ThemedText style={styles.commentSubmitText}>Publier</ThemedText>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </ThemedView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F9FAFB' 
  },

  // Header
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 16,
    backgroundColor: '#075E54',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3
  },
  backButton: { 
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8
  },
  headerTitle: { 
    color: '#fff', 
    fontSize: 18, 
    fontWeight: 'bold',
    flex: 1,
    marginHorizontal: 12
  },
  shareButton: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8
  },

  // Scroll
  scrollView: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: 20
  },

  // Post Card
  postCard: {
    backgroundColor: '#fff',
    borderBottomWidth: 8,
    borderBottomColor: '#F3F4F6',
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 16
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 12
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12
  },
  author: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 4
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  cityTime: {
    fontSize: 13,
    color: '#6B7280'
  },
  menuButton: {
    padding: 8
  },
  postContent: {
    fontSize: 15,
    lineHeight: 22,
    color: '#374151',
    paddingHorizontal: 20,
    marginBottom: 12
  },
  imageContainer: {
    width: '100%',
    marginTop: 8,
    paddingHorizontal: 12
  },
  postImage: {
    width: '100%',
    height: 350,
    backgroundColor: '#F3F4F6',
    borderRadius: 12
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  statText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500'
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 20
  },
  actionsRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 6
  },
  actionDivider: {
    width: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 6
  },
  actionText: {
    fontSize: 15,
    color: '#6B7280',
    fontWeight: '600'
  },
  likedText: {
    color: '#EF4444'
  },

  // Comments Section
  commentsSection: {
    backgroundColor: '#fff',
    marginTop: 8,
    paddingTop: 20,
    marginHorizontal: 12,
    borderRadius: 16,
    marginBottom: 20,
    paddingBottom: 20
  },
  commentsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 16
  },
  commentsSectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827'
  },
  commentsList: {
    paddingHorizontal: 20,
    gap: 12
  },
  commentCard: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    marginHorizontal: 20
  },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12
  },
  commentContent: {
    flex: 1
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#111827'
  },
  commentTime: {
    fontSize: 12,
    color: '#9CA3AF'
  },
  commentText: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20
  },
  emptyComments: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 32
  },
  emptyCommentsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 12
  },
  emptyCommentsSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4
  },

  // Comment Input - POSITION ABSOLUE EN BAS
  commentInputContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4
  },
  commentInputAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 14
  },
  commentInputWrapper: {
    flex: 1
  },
  commentInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#111827',
    maxHeight: 100,
    marginBottom: 10
  },
  commentInputActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10
  },
  commentCancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F4F6'
  },
  commentCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280'
  },
  commentSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#075E54'
  },
  commentSubmitBtnDisabled: {
    backgroundColor: '#9CA3AF'
  },
  commentSubmitText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff'
  }
});