"use client"

import { uploadToCloudinary } from "@/lib/cloudinary"
import { MaterialIcons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as DocumentPicker from "expo-document-picker"
import * as ImagePicker from "expo-image-picker"
import { router, useLocalSearchParams } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

const API_BASE_URL = "https://sogetrag.com/api/messaging_api.php"

export const unstable_settings = {
  headerShown: false,
}

interface Message {
  id: string
  text: string
  from: "me" | "other"
  time: string
  status: "sending" | "sent" | "read" | "error"
  image?: string | null
  file?: { name: string; size: number; url: string } | null
  reply_to?: any
  expediteur_nom?: string
  expediteur_photo?: string
  expediteur_matricule?: string
}

export default function ChatScreen() {
  const { id, name, avatar, user_matricule, type } = useLocalSearchParams()
  const [message, setMessage] = useState("")
  const [menuVisible, setMenuVisible] = useState(false)
  const [attachMenuVisible, setAttachMenuVisible] = useState(false)
  const [emojiPickerVisible, setEmojiPickerVisible] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number; uri: string } | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [currentUserMatricule, setCurrentUserMatricule] = useState<string>("")
  const [contactStatus, setContactStatus] = useState<"online" | "offline">("offline")
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const isGroupChat = type === "groupe"

  const flatListRef = useRef<FlatList>(null)
  const isUserScrolling = useRef(false)
  const lastMessageCount = useRef(0)

  const emojis = [
    "😀",
    "😃",
    "😄",
    "😁",
    "😆",
    "😅",
    "🤣",
    "😂",
    "🙂",
    "🙃",
    "😉",
    "😊",
    "😇",
    "🥰",
    "😍",
    "🤩",
    "😘",
    "😗",
    "😚",
    "😙",
    "😋",
    "😛",
    "😜",
    "🤪",
    "😝",
    "🤑",
    "🤗",
    "🤭",
    "🤫",
    "🤔",
    "🤐",
    "🤨",
    "😐",
    "😑",
    "😶",
    "😏",
    "😒",
    "🙄",
    "😬",
    "🤥",
    "😌",
    "😔",
    "😪",
    "🤤",
    "😴",
    "😷",
    "🤒",
    "🤕",
    "🤢",
    "🤮",
    "🤧",
    "🥵",
    "🥶",
    "😵",
    "🤯",
    "🤠",
    "🥳",
    "😎",
    "🤓",
    "🧐",
    "😕",
    "😟",
    "🙁",
    "😮",
    "😯",
    "😲",
    "😳",
    "🥺",
    "😦",
    "😧",
    "😨",
    "😰",
    "😥",
    "😢",
    "😭",
    "😱",
    "😖",
    "😣",
    "😞",
    "😓",
    "👍",
    "👎",
    "👌",
    "✌️",
    "🤞",
    "🤟",
    "🤘",
    "🤙",
    "👏",
    "🙌",
    "👐",
    "🤲",
    "🤝",
    "🙏",
    "✍️",
    "💪",
    "❤️",
    "🧡",
    "💛",
    "💚",
    "💙",
    "💜",
    "🖤",
    "🤍",
    "💔",
    "❣️",
    "💕",
    "💞",
    "💓",
    "💗",
    "💖",
    "💘",
    "🔥",
    "✨",
    "💫",
    "⭐",
    "🌟",
    "💥",
    "💯",
    "✔️",
  ]

  useEffect(() => {
    const loadUserMatricule = async () => {
      try {
        if (user_matricule) {
          setCurrentUserMatricule(user_matricule as string)
        } else {
          const json = await AsyncStorage.getItem("USER_LOGGED")
          if (json) {
            const data = JSON.parse(json)
            setCurrentUserMatricule(data.infos.matricule_gen || data.infos.matricule)
          }
        }
      } catch (error) {
        console.error("Erreur chargement matricule:", error)
      }
    }
    loadUserMatricule()
  }, [user_matricule])

  useEffect(() => {
    setConversationId(id as string)
  }, [id])

  const loadMessages = useCallback(async () => {
    if (!conversationId || !currentUserMatricule) {
      setLoading(false)
      return
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}?action=messages&conversation_id=${conversationId}&user_matricule=${encodeURIComponent(currentUserMatricule)}&_=${Date.now()}`,
      )
      const data = await response.json()

      if (data.success) {
        const formattedMessages: Message[] = (data.data || [])
          .filter((msg: any) => msg.id != null)
          .map((msg: any) => ({
            id: String(msg.id),
            text: msg.contenu || "",
            from: msg.expediteur_matricule === currentUserMatricule ? "me" : "other",
            time: msg.time_display || "",
            status: msg.lu ? "read" : "sent",
            image: msg.type_message === "image" || msg.fichier_type === "image" ? msg.fichier_url : undefined,
            file:
              msg.type_message === "document" || msg.fichier_type === "document"
                ? {
                    name: msg.fichier_nom || "Document",
                    size: msg.fichier_taille || 0,
                    url: msg.fichier_url,
                  }
                : undefined,
            expediteur_nom: msg.expediteur_nom || "",
            expediteur_photo: msg.expediteur_photo || "",
            expediteur_matricule: msg.expediteur_matricule || "",
          }))

        const hasNewMessages = formattedMessages.length > lastMessageCount.current
        lastMessageCount.current = formattedMessages.length

        setMessages(formattedMessages)

        if (hasNewMessages && !isUserScrolling.current) {
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true })
          }, 100)
        }

        if (formattedMessages.length > 0) {
          markMessagesAsRead()
        }
      }
    } catch (error) {
      console.error("Erreur chargement messages:", error)
    } finally {
      setLoading(false)
    }
  }, [conversationId, currentUserMatricule])

  useEffect(() => {
    if (conversationId && currentUserMatricule) {
      loadMessages()
    }
  }, [conversationId, currentUserMatricule, loadMessages])

  useEffect(() => {
    if (!conversationId || !currentUserMatricule) return

    const interval = setInterval(() => {
      loadMessages()
    }, 5000)

    return () => clearInterval(interval)
  }, [conversationId, currentUserMatricule, loadMessages])

  const markMessagesAsRead = async () => {
    if (!conversationId || !currentUserMatricule) return

    try {
      await fetch(`${API_BASE_URL}?action=mark_read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: conversationId,
          user_matricule: currentUserMatricule,
        }),
      })
    } catch (error) {
      console.error("Erreur marquage lu:", error)
    }
  }

  const openPdfFile = async (fileUrl: string, fileName: string) => {
    try {
      const supported = await Linking.canOpenURL(fileUrl)
      if (supported) {
        await Linking.openURL(fileUrl)
      } else {
        Alert.alert("Erreur", "Impossible d'ouvrir ce fichier. URL non supportée.")
      }
    } catch (error) {
      console.error("Erreur ouverture PDF:", error)
      Alert.alert("Erreur", "Impossible d'ouvrir le fichier PDF")
    }
  }

  const pickImage = async () => {
    setAttachMenuVisible(false)

    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()

      if (!permissionResult.granted) {
        Alert.alert("Permission refusée", "Vous devez autoriser l'accès à la galerie pour envoyer des photos.")
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      })

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0]
        setSelectedImage(asset.uri)
      }
    } catch (error) {
      console.error("Erreur selection image:", error)
      Alert.alert("Erreur", "Impossible de sélectionner l'image")
    }
  }

  const takePhoto = async () => {
    setAttachMenuVisible(false)

    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync()

      if (!permissionResult.granted) {
        Alert.alert("Permission refusée", "Vous devez autoriser l'accès à la caméra pour prendre des photos.")
        return
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      })

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0]
        setSelectedImage(asset.uri)
      }
    } catch (error) {
      console.error("Erreur camera:", error)
      Alert.alert("Erreur", "Impossible de prendre la photo")
    }
  }

  const pickDocument = async () => {
    setAttachMenuVisible(false)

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
      console.error("Erreur selection document:", error)
      Alert.alert("Erreur", "Impossible de selectionner le document")
    }
  }

  const addEmoji = (emoji: string) => {
    setMessage((prev) => prev + emoji)
  }

  const sendMessage = async () => {
    if (!message.trim() && !selectedImage && !selectedFile) return
    if (!currentUserMatricule) return

    const tempId = `temp_${Date.now()}`
    let imageUrl: string | null = null
    let fileUrl: string | null = null
    let fileName: string | null = null
    let fileSize: number | null = null

    if (selectedImage) {
      try {
        setUploadingImage(true)
        imageUrl = await uploadToCloudinary(selectedImage)
        if (!imageUrl) {
          Alert.alert("Erreur", "Echec de l'upload de l'image")
          setUploadingImage(false)
          return
        }
      } catch (error) {
        console.error("Erreur upload image:", error)
        Alert.alert("Erreur", "Echec de l'upload de l'image")
        setUploadingImage(false)
        return
      }
      setUploadingImage(false)
    }

    if (selectedFile) {
      try {
        setUploadingFile(true)
        fileUrl = await uploadToCloudinary(selectedFile.uri, "raw")
        fileName = selectedFile.name
        fileSize = selectedFile.size
        if (!fileUrl) {
          Alert.alert("Erreur", "Echec de l'upload du document")
          setUploadingFile(false)
          return
        }
      } catch (error) {
        console.error("Erreur upload document:", error)
        Alert.alert("Erreur", "Echec de l'upload du document")
        setUploadingFile(false)
        return
      }
      setUploadingFile(false)
    }

    const newMsg: Message = {
      id: tempId,
      text: message.trim(),
      from: "me",
      time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      status: "sending",
      image: imageUrl || undefined,
      file: fileUrl ? { name: fileName || "Document", size: fileSize || 0, url: fileUrl } : undefined,
    }

    setMessages((prev) => [...prev, newMsg])
    setMessage("")
    setSelectedImage(null)
    setSelectedFile(null)

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true })
    }, 100)

    try {
      const response = await fetch(`${API_BASE_URL}?action=send_message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: conversationId,
          expediteur_matricule: currentUserMatricule,
          contenu: message.trim() || (imageUrl ? "image" : "document"),
          type_message: imageUrl ? "image" : fileUrl ? "document" : "texte",
          fichier_url: imageUrl || fileUrl || null,
          fichier_nom: imageUrl ? `photo_${Date.now()}.jpg` : fileName || null,
          fichier_taille: fileSize || null,
          fichier_type: imageUrl ? "image" : fileUrl ? "document" : null,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? { ...m, id: data.message_id != null ? String(data.message_id) : tempId, status: "sent" }
              : m,
          ),
        )
      } else {
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, status: "error" } : m)))
        Alert.alert("Erreur", data.error || "Echec de l'envoi")
      }
    } catch (error) {
      console.error("Erreur envoi message:", error)
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, status: "error" } : m)))
      Alert.alert("Erreur", "Erreur de connexion")
    }
  }

  const renderStatusIcon = (status: string) => {
    if (status === "sending") {
      return <ActivityIndicator size={12} color="#9CA3AF" />
    } else if (status === "sent") {
      return <MaterialIcons name="done" size={14} color="#9CA3AF" />
    } else if (status === "read") {
      return <MaterialIcons name="done-all" size={14} color="#059669" />
    } else if (status === "error") {
      return <MaterialIcons name="error" size={14} color="#EF4444" />
    }
    return null
  }

  const renderItem = ({ item, index }: { item: Message; index: number }) => {
    const isMe = item.from === "me"

    // Pour les groupes, comparer le matricule pour savoir si c'est la même personne
    // Pour les chats individuels, comparer le "from"
    const previousMessage = index > 0 ? messages[index - 1] : null
    const showAvatar = !isMe && (
      index === 0 ||
      (isGroupChat
        ? previousMessage?.expediteur_matricule !== item.expediteur_matricule
        : previousMessage?.from !== item.from
      )
    )

    // Pour les groupes, utiliser la vraie photo de l'expéditeur
    const senderPhoto = isGroupChat && !isMe && item.expediteur_photo
      ? item.expediteur_photo
      : (avatar as string) || `https://i.pravatar.cc/150?img=${id}`

    const senderName = isGroupChat && !isMe ? item.expediteur_nom : null

    return (
      <View style={[styles.messageRow, isMe && styles.myMessageRow]}>
        {!isMe && (
          <View style={styles.avatarContainer}>
            {showAvatar ? (
              <Image
                source={{ uri: senderPhoto }}
                style={styles.messageAvatar}
              />
            ) : (
              <View style={styles.avatarPlaceholder} />
            )}
          </View>
        )}

        <View style={[styles.messageBubble, isMe ? styles.myMessage : styles.otherMessage]}>
          {/* Nom de l'expéditeur pour les groupes */}
          {isGroupChat && !isMe && senderName && (
            <Text style={styles.senderName}>{senderName}</Text>
          )}

          {item.image && (
            <TouchableOpacity onPress={() => setPreviewImage(item.image!)}>
              <Image source={{ uri: item.image }} style={styles.messageImage} resizeMode="cover" />
            </TouchableOpacity>
          )}

          {item.file && (
            <TouchableOpacity
              style={styles.fileContainer}
              onPress={() => openPdfFile(item.file!.url, item.file!.name)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="picture-as-pdf" size={32} color="#EF4444" />
              <View style={styles.fileInfo}>
                <Text style={[styles.fileName, isMe && { color: "#fff" }]} numberOfLines={1}>
                  {item.file.name}
                </Text>
                <Text style={[styles.fileSize, isMe && { color: "rgba(255,255,255,0.7)" }]}>
                  PDF - {(item.file.size / 1024).toFixed(0)} Ko
                </Text>
              </View>
              <MaterialIcons name="download" size={24} color={isMe ? "rgba(255,255,255,0.8)" : "#059669"} />
            </TouchableOpacity>
          )}

          {item.text && item.text !== "image" && item.text !== "document" && (
            <Text style={[styles.messageText, isMe && styles.myMessageText]}>{item.text}</Text>
          )}

          <View style={styles.messageFooter}>
            <Text style={[styles.timeText, isMe && styles.myTimeText]}>{item.time}</Text>
            {isMe && renderStatusIcon(item.status)}
          </View>
        </View>
      </View>
    )
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Chargement des messages...</Text>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Image source={{ uri: (avatar as string) || `https://i.pravatar.cc/150?img=${id}` }} style={styles.avatar} />
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{name || "Conversation"}</Text>
          <Text style={styles.headerStatus}>{contactStatus === "online" ? "En ligne" : "Hors ligne"}</Text>
        </View>
        <TouchableOpacity style={styles.menuButton} onPress={() => setMenuVisible(!menuVisible)}>
          <MaterialIcons name="more-vert" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {menuVisible && (
        <>
          <TouchableOpacity style={styles.dropdownOverlay} activeOpacity={1} onPress={() => setMenuVisible(false)} />
          <View style={styles.dropdown}>
            <TouchableOpacity style={styles.dropdownItem} onPress={() => setMenuVisible(false)}>
              <MaterialIcons name="person" size={20} color="#059669" />
              <Text style={styles.dropdownText}>Voir le profil</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity style={styles.dropdownItem} onPress={() => setMenuVisible(false)}>
              <MaterialIcons name="search" size={20} color="#059669" />
              <Text style={styles.dropdownText}>Rechercher</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity style={styles.dropdownItem} onPress={() => setMenuVisible(false)}>
              <MaterialIcons name="notifications-off" size={20} color="#059669" />
              <Text style={styles.dropdownText}>Muet</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity style={styles.dropdownItem} onPress={() => setMenuVisible(false)}>
              <MaterialIcons name="block" size={20} color="#EF4444" />
              <Text style={[styles.dropdownText, { color: "#EF4444" }]}>Bloquer</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 20}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item, index) => item.id || `msg_${index}`}
          renderItem={renderItem}
          contentContainerStyle={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => {
            isUserScrolling.current = true
          }}
          onScrollEndDrag={() => {
            setTimeout(() => {
              isUserScrolling.current = false
            }, 2000)
          }}
          onMomentumScrollEnd={() => {
            setTimeout(() => {
              isUserScrolling.current = false
            }, 1000)
          }}
        />

        <View style={styles.dateSeparator}>
          <View style={styles.dateLine} />
          <Text style={styles.dateText}>Aujourd'hui</Text>
          <View style={styles.dateLine} />
        </View>

        <View style={styles.inputContainer}>
          <TouchableOpacity style={styles.attachButton} onPress={() => setAttachMenuVisible(!attachMenuVisible)}>
            <MaterialIcons name="add-circle-outline" size={26} color="#059669" />
          </TouchableOpacity>
          <View style={styles.inputWrapper}>
            {selectedImage && (
              <View style={styles.previewContainer}>
                <Image source={{ uri: selectedImage }} style={styles.previewImage} />
                <TouchableOpacity style={styles.removePreview} onPress={() => setSelectedImage(null)}>
                  <MaterialIcons name="close" size={16} color="#fff" />
                </TouchableOpacity>
                {uploadingImage && (
                  <View style={styles.uploadingOverlay}>
                    <ActivityIndicator size="small" color="#059669" />
                    <Text style={styles.uploadingText}>Upload...</Text>
                  </View>
                )}
              </View>
            )}

            {selectedFile && (
              <View style={styles.previewFileContainer}>
                <MaterialIcons name="picture-as-pdf" size={24} color="#EF4444" />
                <Text style={styles.previewFileName} numberOfLines={1}>
                  {selectedFile.name}
                </Text>
                <TouchableOpacity onPress={() => setSelectedFile(null)}>
                  <MaterialIcons name="close" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>
            )}

            <TextInput
              style={styles.input}
              placeholder="Écrire un message..."
              placeholderTextColor="#9CA3AF"
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={500}
            />
            <TouchableOpacity style={styles.emojiButton} onPress={() => setEmojiPickerVisible(!emojiPickerVisible)}>
              <MaterialIcons name="emoji-emotions" size={22} color="#6B7280" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[
              styles.sendButton,
              !message.trim() && !selectedImage && !selectedFile && styles.sendButtonDisabled,
              (sending || uploadingImage || uploadingFile) && styles.sendButtonDisabled,
            ]}
            onPress={sendMessage}
            disabled={
              (!message.trim() && !selectedImage && !selectedFile) || sending || uploadingImage || uploadingFile
            }
          >
            {sending || uploadingImage || uploadingFile ? (
              <ActivityIndicator size={18} color="#fff" />
            ) : (
              <MaterialIcons name="send" size={22} color="#fff" />
            )}
          </TouchableOpacity>
        </View>

        {attachMenuVisible && (
          <>
            <TouchableOpacity
              style={styles.attachOverlay}
              activeOpacity={1}
              onPress={() => setAttachMenuVisible(false)}
            />
            <View style={styles.attachMenu}>
              <TouchableOpacity style={styles.attachMenuItem} onPress={takePhoto}>
                <View style={[styles.attachIconContainer, { backgroundColor: "#D1FAE5" }]}>
                  <MaterialIcons name="camera-alt" size={24} color="#059669" />
                </View>
                <Text style={styles.attachMenuText}>Camera</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachMenuItem} onPress={pickImage}>
                <View style={[styles.attachIconContainer, { backgroundColor: "#DBEAFE" }]}>
                  <MaterialIcons name="image" size={24} color="#2563EB" />
                </View>
                <Text style={styles.attachMenuText}>Galerie</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.attachMenuItem} onPress={pickDocument}>
                <View style={[styles.attachIconContainer, { backgroundColor: "#FEE2E2" }]}>
                  <MaterialIcons name="picture-as-pdf" size={24} color="#EF4444" />
                </View>
                <Text style={styles.attachMenuText}>Document PDF</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {emojiPickerVisible && (
          <>
            <TouchableOpacity
              style={styles.emojiOverlay}
              activeOpacity={1}
              onPress={() => setEmojiPickerVisible(false)}
            />
            <View style={styles.emojiPicker}>
              <View style={styles.emojiHeader}>
                <Text style={styles.emojiTitle}>Choisir un emoji</Text>
                <TouchableOpacity onPress={() => setEmojiPickerVisible(false)}>
                  <MaterialIcons name="close" size={24} color="#6B7280" />
                </TouchableOpacity>
              </View>
              <FlatList
                data={emojis}
                keyExtractor={(item, index) => index.toString()}
                numColumns={8}
                renderItem={({ item }) => (
                  <TouchableOpacity style={styles.emojiItem} onPress={() => addEmoji(item)}>
                    <Text style={styles.emojiText}>{item}</Text>
                  </TouchableOpacity>
                )}
                contentContainerStyle={styles.emojiGrid}
                showsVerticalScrollIndicator={false}
                style={styles.emojiList}
              />
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      <Modal visible={!!previewImage} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.imagePreviewOverlay}>
          <TouchableOpacity style={styles.imagePreviewClose} onPress={() => setPreviewImage(null)}>
            <MaterialIcons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {previewImage && (
            <Image source={{ uri: previewImage }} style={styles.imagePreviewFull} resizeMode="contain" />
          )}
        </View>
      </Modal>
    </View>
  )
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window")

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
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#059669",
    paddingTop: 48,
    paddingBottom: 16,
    paddingHorizontal: 16,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: 4,
    marginRight: 8,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginRight: 12,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "600",
  },
  headerStatus: {
    color: "#D1FAE5",
    fontSize: 12,
    marginTop: 2,
  },
  menuButton: {
    padding: 4,
  },
  dropdownOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998,
  },
  dropdown: {
    position: "absolute",
    top: 100,
    right: 16,
    backgroundColor: "#fff",
    minWidth: 200,
    borderRadius: 16,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    zIndex: 999,
    paddingVertical: 8,
  },
  dropdownItem: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dropdownText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#374151",
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginHorizontal: 12,
  },
  keyboardView: {
    flex: 1,
  },
  messagesContainer: {
    padding: 16,
    paddingBottom: 8,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  messageRow: {
    flexDirection: "row",
    marginBottom: 8,
    alignItems: "flex-end",
  },
  myMessageRow: {
    justifyContent: "flex-end",
  },
  avatarContainer: {
    width: 32,
    marginRight: 8,
  },
  messageAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
  },
  messageBubble: {
    maxWidth: "75%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    overflow: "hidden",
  },
  myMessage: {
    backgroundColor: "#059669",
    borderBottomRightRadius: 4,
  },
  otherMessage: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#059669",
    marginBottom: 4,
  },
  messageImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginBottom: 8,
  },
  fileContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.05)",
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 2,
  },
  fileSize: {
    fontSize: 12,
    color: "#6B7280",
  },
  messageText: {
    fontSize: 15,
    color: "#374151",
    lineHeight: 20,
  },
  myMessageText: {
    color: "#fff",
  },
  messageFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  timeText: {
    fontSize: 11,
    color: "#9CA3AF",
  },
  myTimeText: {
    color: "rgba(255,255,255,0.8)",
  },
  dateSeparator: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  dateText: {
    paddingHorizontal: 12,
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 24,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    gap: 8,
  },
  attachButton: {
    padding: 8,
    marginBottom: 4,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    backgroundColor: "#F3F4F6",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 150,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#111827",
    maxHeight: 80,
    paddingVertical: 0,
    minWidth: 100,
  },
  emojiButton: {
    padding: 4,
    marginLeft: 4,
  },
  sendButton: {
    backgroundColor: "#059669",
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  sendButtonDisabled: {
    backgroundColor: "#D1D5DB",
    elevation: 0,
    shadowOpacity: 0,
  },
  previewContainer: {
    position: "relative",
    marginRight: 8,
    marginBottom: 8,
  },
  previewImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  removePreview: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: "#EF4444",
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.8)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  uploadingText: {
    fontSize: 10,
    color: "#374151",
    marginTop: 4,
  },
  previewFileContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    padding: 8,
    borderRadius: 8,
    marginRight: 8,
    marginBottom: 8,
    gap: 8,
    maxWidth: 200,
  },
  previewFileName: {
    flex: 1,
    fontSize: 12,
    color: "#374151",
    fontWeight: "500",
  },
  attachOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    top: 0,
    zIndex: 998,
  },
  attachMenu: {
    position: "absolute",
    bottom: 120,
    left: 16,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 12,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    zIndex: 999,
    gap: 8,
  },
  attachMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    borderRadius: 12,
  },
  attachIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  attachMenuText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },
  emojiOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    top: 0,
    zIndex: 998,
  },
  emojiPicker: {
    position: "absolute",
    bottom: 120,
    left: 16,
    right: 16,
    backgroundColor: "#fff",
    borderRadius: 20,
    maxHeight: 300,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    zIndex: 999,
  },
  emojiHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  emojiTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },
  emojiList: {
    maxHeight: 240,
  },
  emojiGrid: {
    padding: 8,
  },
  emojiItem: {
    width: "12.5%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
  },
  emojiText: {
    fontSize: 28,
  },
  imagePreviewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  imagePreviewClose: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 10,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 25,
  },
  imagePreviewFull: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.8,
  },
})
