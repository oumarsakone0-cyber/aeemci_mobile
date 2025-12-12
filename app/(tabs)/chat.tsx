"use client"
import { MaterialIcons } from "@expo/vector-icons"
import AsyncStorage from "@react-native-async-storage/async-storage"
import axios from "axios"
import { useRouter } from "expo-router"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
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

const API_BASE_URL = "https://sogetrag.com/api/messaging_api.php"
const API_VERIFY_URL = "https://sogetrag.com/api/update_payment_status.php"

export default function Conversations() {
  const router = useRouter()
  const [menuVisible, setMenuVisible] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [searchText, setSearchText] = useState("")
  const [matricule, setMatricule] = useState("")
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [conversations, setConversations] = useState([])
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [verifying, setVerifying] = useState(false)
  const [contactInfo, setContactInfo] = useState<any>(null)

  const [groupModalVisible, setGroupModalVisible] = useState(false)
  const [groupName, setGroupName] = useState("")
  const [groupMatricule, setGroupMatricule] = useState("")
  const [groupMembers, setGroupMembers] = useState<any[]>([])
  const [groupVerifying, setGroupVerifying] = useState(false)
  const [groupLoading, setGroupLoading] = useState(false)

  useEffect(() => {
    loadUserData()
  }, [])

  const updateUserStatus = useCallback(async (userMatricule: string, status: "online" | "offline") => {
    try {
      await fetch(`${API_BASE_URL}?action=update_status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_matricule: userMatricule,
          status: status,
        }),
      })
    } catch (error) {
      console.error("Erreur mise à jour statut:", error)
    }
  }, [])

  const loadUserData = async () => {
    try {
      const json = await AsyncStorage.getItem("USER_LOGGED")
      if (json) {
        const data = JSON.parse(json)
        setCurrentUser(data.infos)
        const userMatricule = data.infos.matricule_gen || data.infos.matricule
        if (userMatricule) {
          await updateUserStatus(userMatricule, "online")
          loadConversations(userMatricule)
        }
      } else {
        Alert.alert("Erreur", "Aucun utilisateur connecté")
        router.replace("/login")
      }
    } catch (error) {
      console.error("Erreur chargement données utilisateur:", error)
      Alert.alert("Erreur", "Impossible de charger les données utilisateur")
    }
  }

  const loadConversations = async (userMatricule: string) => {
    try {
      setLoading(true)
      const response = await fetch(
        `${API_BASE_URL}?action=conversations&user_matricule=${encodeURIComponent(userMatricule)}&_=${Date.now()}`,
      )
      const data = await response.json()
      if (data.success) {
        setConversations(data.data || [])
      } else {
        console.error("Erreur API:", data.error)
      }
    } catch (error) {
      console.error("Erreur chargement conversations:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const stats = useMemo(() => {
    const total = conversations.length
    const unread = conversations.filter((c: any) => c.messages_non_lus > 0).length
    const online = conversations.filter((c: any) => c.statut_contact === "online").length
    return { total, unread, online }
  }, [conversations])

  const filteredConversations = useMemo(() => {
    if (!searchText) return conversations
    return conversations.filter((c: any) => c.nom_affiche?.toLowerCase().includes(searchText.toLowerCase()))
  }, [searchText, conversations])

  const onRefresh = () => {
    setRefreshing(true)
    if (currentUser) {
      loadConversations(currentUser.matricule_gen || currentUser.matricule)
    }
  }

  const handleMatriculeChange = (text: string) => {
    let raw = text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (raw.length > 3) raw = raw.slice(0, 3) + "-" + raw.slice(3)
    if (raw.length > 7) raw = raw.slice(0, 7) + "-" + raw.slice(7)
    if (raw.length > 10) raw = raw.slice(0, 10) + "-" + raw.slice(10, 13)
    setMatricule(raw.slice(0, 14))
  }

  const handleGroupMatriculeChange = (text: string) => {
    let raw = text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
    if (raw.length > 3) raw = raw.slice(0, 3) + "-" + raw.slice(3)
    if (raw.length > 7) raw = raw.slice(0, 7) + "-" + raw.slice(7)
    if (raw.length > 10) raw = raw.slice(0, 10) + "-" + raw.slice(10, 13)
    setGroupMatricule(raw.slice(0, 14))
  }

  const verifyMatriculeWithAPI = async (matriculeToVerify: string) => {
    try {
      setVerifying(true)
      const response = await axios.post(API_VERIFY_URL, {
        matricule: matriculeToVerify,
      })

      if (response.data.success) {
        const membre = response.data.membre
        if (membre.statut_paiement === "PAYE") {
          setContactInfo({
            photo_membre: membre.photo_membre,
            nom: membre.nom,
            prenom: membre.prenom,
            matricule_gen: membre.matricule_gen,
            region: membre.region,
            qualite_membre: membre.qualite_membre,
          })
          return {
            valid: true,
            membre: membre,
            displayName: `${membre.prenom} ${membre.nom}`,
          }
        } else {
          return {
            valid: false,
            message: `Le membre ${membre.prenom || ""} ${membre.nom || ""} n'a pas effectué son paiement.`,
            membre: membre,
          }
        }
      } else {
        return {
          valid: false,
          message: response.data.message || "Ce matricule n'existe pas ou le paiement n'a pas été effectué.",
        }
      }
    } catch (error) {
      console.error("Erreur vérification matricule:", error)
      return {
        valid: false,
        message: "Erreur lors de la vérification du matricule",
      }
    } finally {
      setVerifying(false)
    }
  }

  const verifyGroupMemberMatricule = async (matriculeToVerify: string) => {
    try {
      setGroupVerifying(true)
      const response = await axios.post(API_VERIFY_URL, {
        matricule: matriculeToVerify,
      })

      if (response.data.success) {
        const membre = response.data.membre
        if (membre.statut_paiement === "PAYE") {
          return {
            valid: true,
            membre: {
              photo_membre: membre.photo_membre,
              nom: membre.nom,
              prenom: membre.prenom,
              matricule_gen: membre.matricule_gen,
              region: membre.region,
              qualite_membre: membre.qualite_membre,
            },
          }
        } else {
          return {
            valid: false,
            message: `Le membre ${membre.prenom || ""} ${membre.nom || ""} n'a pas effectué son paiement.`,
          }
        }
      } else {
        return {
          valid: false,
          message: response.data.message || "Ce matricule n'existe pas ou le paiement n'a pas été effectué.",
        }
      }
    } catch (error) {
      console.error("Erreur vérification matricule:", error)
      return {
        valid: false,
        message: "Erreur lors de la vérification du matricule",
      }
    } finally {
      setGroupVerifying(false)
    }
  }

  const handleAddGroupMember = async () => {
    if (!groupMatricule.trim() || groupMatricule.length < 14) {
      Alert.alert("Erreur", "Veuillez entrer un matricule valide (format: XXX-XXX-XX-XXX)")
      return
    }

    const userMatricule = currentUser?.matricule_gen || currentUser?.matricule
    if (groupMatricule === userMatricule) {
      Alert.alert("Info", "Vous serez automatiquement ajouté au groupe en tant que créateur")
      setGroupMatricule("")
      return
    }

    // Vérifier si le membre est déjà ajouté
    if (groupMembers.some((m) => m.matricule_gen === groupMatricule)) {
      Alert.alert("Info", "Ce membre est déjà dans la liste")
      setGroupMatricule("")
      return
    }

    const result = await verifyGroupMemberMatricule(groupMatricule)
    if (result.valid && result.membre) {
      setGroupMembers([...groupMembers, result.membre])
      setGroupMatricule("")
    } else {
      Alert.alert("Matricule non valide", result.message || "Impossible de vérifier ce matricule")
    }
  }

  const handleRemoveGroupMember = (matriculeToRemove: string) => {
    setGroupMembers(groupMembers.filter((m) => m.matricule_gen !== matriculeToRemove))
  }

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      Alert.alert("Erreur", "Veuillez entrer un nom pour le groupe")
      return
    }

    if (groupMembers.length < 1) {
      Alert.alert("Erreur", "Veuillez ajouter au moins un membre au groupe")
      return
    }

    setGroupLoading(true)
    try {
      const userMatricule = currentUser?.matricule_gen || currentUser?.matricule
      const membresMatricules = groupMembers.map((m) => m.matricule_gen)

      const response = await fetch(`${API_BASE_URL}?action=create_conversation`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          createur_matricule: userMatricule,
          type_conversation: "groupe",
          nom_groupe: groupName.trim(),
          membres_groupe: membresMatricules,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setGroupModalVisible(false)
        setGroupName("")
        setGroupMatricule("")
        setGroupMembers([])
        await loadConversations(userMatricule)

        router.push({
          pathname: `/chat/${data.conversation_id}`,
          params: {
            id: data.conversation_id,
            name: groupName.trim(),
            type: "groupe",
            user_matricule: userMatricule,
          },
        })

        Alert.alert("Succès", `Le groupe "${groupName.trim()}" a été créé avec ${groupMembers.length + 1} membres`)
      } else {
        Alert.alert("Erreur", data.error || "Impossible de créer le groupe")
      }
    } catch (error) {
      console.error("Erreur création groupe:", error)
      Alert.alert("Erreur", "Erreur de connexion au serveur")
    } finally {
      setGroupLoading(false)
    }
  }

  const closeGroupModal = () => {
    setGroupModalVisible(false)
    setGroupName("")
    setGroupMatricule("")
    setGroupMembers([])
  }

  const handleStartConversation = async () => {
    if (!matricule.trim() || matricule.length < 14) {
      Alert.alert("Erreur", "Veuillez entrer un matricule valide (format: XXX-XXX-XX-XXX)")
      return
    }

    const userMatricule = currentUser?.matricule_gen || currentUser?.matricule
    if (matricule === userMatricule) {
      Alert.alert("Erreur", "Vous ne pouvez pas créer une conversation avec vous-même")
      return
    }

    setLoading(true)
    try {
      const verificationResult = await verifyMatriculeWithAPI(matricule)
      if (!verificationResult.valid) {
        Alert.alert("Matricule non valide", verificationResult.message, [
          { text: "OK", onPress: () => setLoading(false) },
        ])
        return
      }
      await createConversation(verificationResult.membre)
    } catch (error) {
      console.error("Erreur:", error)
      Alert.alert("Erreur", "Une erreur est survenue")
      setLoading(false)
    }
  }

  const createConversation = async (membreInfo: any) => {
    try {
      const userMatricule = currentUser?.matricule_gen || currentUser?.matricule
      const response = await fetch(`${API_BASE_URL}?action=create_conversation`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          createur_matricule: userMatricule,
          type_conversation: "individuel",
          destinataire_matricule: matricule,
        }),
      })

      const data = await response.json()
      if (data.success) {
        setModalVisible(false)
        setMatricule("")
        setContactInfo(null)
        await loadConversations(userMatricule)

        router.push({
          pathname: `/chat/${data.conversation_id}`,
          params: {
            id: data.conversation_id,
            name: `${membreInfo.prenom} ${membreInfo.nom}`,
            avatar: membreInfo.photo_membre,
            matricule_contact: matricule,
            user_matricule: userMatricule,
          },
        })

        if (data.already_exists) {
          Alert.alert("Info", "Conversation existante ouverte")
        } else {
          Alert.alert("Succes", `Conversation creee avec ${membreInfo.prenom} ${membreInfo.nom}`)
        }
      } else {
        Alert.alert("Erreur", data.error || "Impossible de créer la conversation")
      }
    } catch (error) {
      console.error("Erreur création conversation:", error)
      Alert.alert("Erreur", "Erreur de connexion au serveur")
    } finally {
      setLoading(false)
    }
  }

  const renderSkeleton = () => (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonAvatar} />
      <View style={{ flex: 1 }}>
        <View style={[styles.skeletonLine, { width: "60%", height: 16 }]} />
        <View style={[styles.skeletonLine, { width: "80%", height: 12, marginTop: 8 }]} />
      </View>
      <View style={styles.skeletonTime} />
    </View>
  )

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.7}
      onPress={() =>
        router.push({
          pathname: `/chat/${item.id}`,
          params: {
            id: item.id,
            name: item.nom_affiche || "Conversation",
            avatar: item.photo_affiche || `https://i.pravatar.cc/150?u=${item.id}`,
            type: item.type_conversation,
            matricule_contact: item.matricule_contact,
            user_matricule: currentUser?.matricule_gen || currentUser?.matricule,
          },
        })
      }
    >
      <View style={styles.avatarWrapper}>
        <Image source={{ uri: item.photo_affiche || `https://i.pravatar.cc/150?u=${item.id}` }} style={styles.avatar} />
        <View style={[styles.statusDot, item.statut_contact === "online" ? styles.online : styles.offline]} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.name}>{item.nom_affiche || "Inconnu"}</Text>
        <Text style={styles.message} numberOfLines={1}>
          {item.dernier_message || "Aucun message"}
        </Text>
      </View>
      <View style={styles.rightContainer}>
        <Text style={styles.time}>{item.time_display || ""}</Text>
        {item.messages_non_lus > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{item.messages_non_lus > 99 ? "99+" : item.messages_non_lus}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  )

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />

      {/* HEADER */}
      <View style={styles.headerContainer}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Conversations</Text>
            <TouchableOpacity style={styles.headerIconBtn} onPress={() => setMenuVisible(!menuVisible)}>
              <MaterialIcons name="more-vert" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <MaterialIcons name="chat-bubble" size={20} color="#fff" />
              <Text style={styles.statValue}>{stats.total}</Text>
              <Text style={styles.statLabel}>Conversations</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <MaterialIcons name="mark-chat-unread" size={20} color="#FCD34D" />
              <Text style={styles.statValue}>{stats.unread}</Text>
              <Text style={styles.statLabel}>Non lues</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <MaterialIcons name="people" size={20} color="#34D399" />
              <Text style={styles.statValue}>{stats.online}</Text>
              <Text style={styles.statLabel}>En ligne</Text>
            </View>
          </View>
        </View>
      </View>

      {/* DROPDOWN MENU */}
      {menuVisible && (
        <>
          <TouchableOpacity style={styles.dropdownOverlay} activeOpacity={1} onPress={() => setMenuVisible(false)} />
          <View style={styles.dropdown}>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={() => {
                setModalVisible(true)
                setMenuVisible(false)
              }}
            >
              <MaterialIcons name="add-circle-outline" size={20} color="#059669" />
              <Text style={styles.dropdownText}>Nouvelle conversation</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={() => {
                setGroupModalVisible(true)
                setMenuVisible(false)
              }}
            >
              <MaterialIcons name="group-add" size={20} color="#059669" />
              <Text style={styles.dropdownText}>Creer un groupe</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity style={styles.dropdownItem} onPress={() => setMenuVisible(false)}>
              <MaterialIcons name="settings" size={20} color="#059669" />
              <Text style={styles.dropdownText}>Parametres</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* RECHERCHE */}
      <View style={styles.searchContainer}>
        <MaterialIcons name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
        <TextInput
          placeholder="Rechercher une conversation..."
          style={styles.searchInput}
          value={searchText}
          onChangeText={setSearchText}
          placeholderTextColor="#9CA3AF"
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText("")}>
            <MaterialIcons name="close" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* LISTE DES CONVERSATIONS */}
      {loading && conversations.length === 0 ? (
        <FlatList
          data={[1, 2, 3, 4]}
          keyExtractor={(item) => String(item)}
          renderItem={renderSkeleton}
          contentContainerStyle={styles.listContent}
        />
      ) : filteredConversations.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialIcons name="chat-bubble-outline" size={80} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Aucune conversation</Text>
          <Text style={styles.emptyText}>
            {searchText ? `Aucun resultat pour "${searchText}"` : "Commencez une nouvelle conversation"}
          </Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => setModalVisible(true)}>
            <MaterialIcons name="add-circle-outline" size={20} color="#fff" />
            <Text style={styles.emptyBtnText}>Nouvelle conversation</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredConversations}
          keyExtractor={(item: any) => item.id?.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#059669"]} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* MODAL NOUVELLE CONVERSATION */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => !loading && setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nouvelle conversation</Text>
              <TouchableOpacity
                onPress={() => {
                  setModalVisible(false)
                  setContactInfo(null)
                  setMatricule("")
                }}
                disabled={loading}
              >
                <MaterialIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <MaterialIcons name="person-outline" size={48} color="#059669" style={{ marginBottom: 16 }} />
              <Text style={styles.modalLabel}>Entrez le matricule du membre</Text>
              <TextInput
                placeholder="XXX-XXX-XX-XXX"
                style={styles.modalInput}
                value={matricule}
                onChangeText={handleMatriculeChange}
                maxLength={14}
                autoFocus={true}
                editable={!loading && !verifying}
              />
              <Text style={styles.modalHint}>Format: 3 caracteres - 3 chiffres - 2 lettres - 3 chiffres</Text>

              {verifying && (
                <View style={styles.verifyingContainer}>
                  <ActivityIndicator size="small" color="#059669" />
                  <Text style={styles.verifyingText}>Verification du matricule...</Text>
                </View>
              )}

              {contactInfo && (
                <View style={styles.contactPreview}>
                  <Image source={{ uri: contactInfo.photo_membre }} style={styles.contactAvatar} />
                  <Text style={styles.contactName}>
                    {contactInfo.prenom} {contactInfo.nom}
                  </Text>
                  <Text style={styles.contactInfo}>
                    {contactInfo.qualite_membre} - {contactInfo.region}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => {
                  setModalVisible(false)
                  setContactInfo(null)
                  setMatricule("")
                }}
                disabled={loading}
              >
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSubmitBtn,
                  (matricule.length < 14 || loading || verifying) && styles.modalSubmitBtnDisabled,
                ]}
                onPress={handleStartConversation}
                disabled={matricule.length < 14 || loading || verifying}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialIcons name="send" size={20} color="#fff" />
                    <Text style={styles.modalSubmitText}>Commencer</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={groupModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => !groupLoading && closeGroupModal()}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: "85%" }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Créer un groupe</Text>
              <TouchableOpacity onPress={closeGroupModal} disabled={groupLoading}>
                <MaterialIcons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.groupModalBody} showsVerticalScrollIndicator={false}>
              {/* Icône groupe */}
              <View style={styles.groupIconContainer}>
                <View style={styles.groupIconCircle}>
                  <MaterialIcons name="group" size={48} color="#059669" />
                </View>
              </View>

              {/* Nom du groupe */}
              <Text style={styles.modalLabel}>Nom du groupe</Text>
              <TextInput
                placeholder="Ex: Famille, Travail, Amis..."
                style={styles.modalInput}
                value={groupName}
                onChangeText={setGroupName}
                maxLength={50}
                editable={!groupLoading}
              />

              {/* Ajout de membres */}
              <Text style={[styles.modalLabel, { marginTop: 20 }]}>Ajouter des membres</Text>
              <View style={styles.addMemberRow}>
                <TextInput
                  placeholder="XXX-XXX-XX-XXX"
                  style={[styles.modalInput, { flex: 1, textAlign: "left" }]}
                  value={groupMatricule}
                  onChangeText={handleGroupMatriculeChange}
                  maxLength={14}
                  editable={!groupLoading && !groupVerifying}
                />
                <TouchableOpacity
                  style={[
                    styles.addMemberBtn,
                    (groupMatricule.length < 14 || groupVerifying) && styles.addMemberBtnDisabled,
                  ]}
                  onPress={handleAddGroupMember}
                  disabled={groupMatricule.length < 14 || groupVerifying}
                >
                  {groupVerifying ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <MaterialIcons name="person-add" size={24} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.modalHint}>Format: 3 caracteres - 3 chiffres - 2 lettres - 3 chiffres</Text>

              {/* Liste des membres ajoutés */}
              {groupMembers.length > 0 && (
                <View style={styles.membersListContainer}>
                  <Text style={styles.membersListTitle}>Membres ajoutés ({groupMembers.length})</Text>
                  {groupMembers.map((member, index) => (
                    <View key={member.matricule_gen || index} style={styles.memberItem}>
                      <Image
                        source={{ uri: member.photo_membre || `https://i.pravatar.cc/150?u=${member.matricule_gen}` }}
                        style={styles.memberAvatar}
                      />
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName}>
                          {member.prenom} {member.nom}
                        </Text>
                        <Text style={styles.memberDetails}>
                          {member.qualite_membre} • {member.region}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.removeMemberBtn}
                        onPress={() => handleRemoveGroupMember(member.matricule_gen)}
                        disabled={groupLoading}
                      >
                        <MaterialIcons name="close" size={20} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              {/* Info créateur */}
              <View style={styles.creatorInfo}>
                <MaterialIcons name="info-outline" size={16} color="#6B7280" />
                <Text style={styles.creatorInfoText}>
                  Vous serez automatiquement ajouté au groupe en tant que créateur
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={closeGroupModal} disabled={groupLoading}>
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSubmitBtn,
                  (!groupName.trim() || groupMembers.length < 1 || groupLoading) && styles.modalSubmitBtnDisabled,
                ]}
                onPress={handleCreateGroup}
                disabled={!groupName.trim() || groupMembers.length < 1 || groupLoading}
              >
                {groupLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <MaterialIcons name="group-add" size={20} color="#fff" />
                    <Text style={styles.modalSubmitText}>Créer</Text>
                  </>
                )}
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
  headerContainer: {
    backgroundColor: "#059669",
  },
  header: {
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
  },
  headerIconBtn: {
    padding: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 8,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingVertical: 16,
    borderRadius: 16,
  },
  statBox: {
    alignItems: "center",
    flex: 1,
  },
  statValue: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 4,
  },
  statLabel: {
    color: "#D1FAE5",
    fontSize: 11,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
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
    top: 120,
    right: 20,
    backgroundColor: "#fff",
    minWidth: 220,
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginVertical: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#111827",
  },
  skeletonCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 16,
    borderRadius: 16,
    elevation: 2,
  },
  skeletonAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#E5E7EB",
    marginRight: 12,
  },
  skeletonLine: {
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
  },
  skeletonTime: {
    width: 40,
    height: 12,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#374151",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#059669",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  avatarWrapper: {
    position: "relative",
    marginRight: 12,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#F3F4F6",
  },
  statusDot: {
    position: "absolute",
    bottom: 2,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: "#fff",
  },
  online: {
    backgroundColor: "#10B981",
  },
  offline: {
    backgroundColor: "#9CA3AF",
  },
  textContainer: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  message: {
    fontSize: 14,
    color: "#6B7280",
  },
  rightContainer: {
    alignItems: "flex-end",
  },
  time: {
    fontSize: 12,
    color: "#9CA3AF",
    marginBottom: 6,
  },
  unreadBadge: {
    backgroundColor: "#059669",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    minWidth: 24,
    alignItems: "center",
  },
  unreadText: {
    fontSize: 12,
    color: "#fff",
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "#fff",
    borderRadius: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },
  modalBody: {
    padding: 24,
    alignItems: "center",
  },
  modalLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 12,
    textAlign: "center",
  },
  modalInput: {
    width: "100%",
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#111827",
    backgroundColor: "#F9FAFB",
    textAlign: "center",
    fontWeight: "600",
    letterSpacing: 1,
  },
  modalHint: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 8,
    textAlign: "center",
  },
  verifyingContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 8,
  },
  verifyingText: {
    fontSize: 14,
    color: "#059669",
  },
  contactPreview: {
    marginTop: 20,
    alignItems: "center",
    padding: 16,
    backgroundColor: "#F0FDF4",
    borderRadius: 12,
    width: "100%",
  },
  contactAvatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    marginBottom: 12,
    borderWidth: 3,
    borderColor: "#059669",
  },
  contactName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 4,
  },
  contactInfo: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },
  modalCancelText: {
    color: "#374151",
    fontWeight: "600",
    fontSize: 15,
  },
  modalSubmitBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#059669",
    elevation: 3,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  modalSubmitText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 15,
  },
  modalSubmitBtnDisabled: {
    opacity: 0.5,
    elevation: 0,
    shadowOpacity: 0,
  },
  groupModalBody: {
    padding: 24,
    maxHeight: 400,
  },
  groupIconContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  groupIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#F0FDF4",
    alignItems: "center",
    justifyContent: "center",
  },
  addMemberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  addMemberBtn: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  addMemberBtnDisabled: {
    opacity: 0.5,
    elevation: 0,
    shadowOpacity: 0,
  },
  membersListContainer: {
    marginTop: 20,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
  },
  membersListTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 12,
  },
  memberItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: "#E5E7EB",
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 2,
  },
  memberDetails: {
    fontSize: 12,
    color: "#6B7280",
  },
  removeMemberBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
  creatorInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
    padding: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
  },
  creatorInfoText: {
    flex: 1,
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
  },
})
