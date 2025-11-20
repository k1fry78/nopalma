import { Linking } from 'react-native';
import React, { useState, useEffect, useRef } from 'react';
import { View, FlatList, KeyboardAvoidingView, Platform, Alert, TouchableOpacity, StatusBar, Modal } from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Avatar,
  IconButton,
  Chip,
  Divider
} from 'react-native-paper';
import { collection, query, where, onSnapshot, doc, getDoc, orderBy, limit } from 'firebase/firestore';
import { useApp } from '../contexts/AppContextVille';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography, CommonStyles } from '../constants/Theme';
import AppIcon from '../components/AppIcon';


export default function ChatScreen({ route, navigation }) {
  const { conversationId: initialConversationId, service, otherUserName, otherUser } = route.params; // ✅ Ajout otherUserName et otherUser
  const { user, sendMessage, markAsRead, db, createConversation } = useApp();

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(initialConversationId);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const flatListRef = useRef();

  // État pour afficher le modal téléphone
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  // Récupérer le numéro de téléphone de l'utilisateur ciblé
  const phoneNumber = otherUser?.telephone || otherUser?.phone || '';

  // Handler pour appeler le numéro sénégalais
  const handleCall = () => {
    if (phoneNumber) {
      // Nettoyer le numéro (enlever espaces, tirets, etc.)
      let clean = phoneNumber.replace(/\D/g, '');
      if (clean.startsWith('221')) {
        clean = clean.slice(3);
      }
      Linking.openURL(`tel:+221${clean}`);
    }
  };

  // ✅ Fonction helper pour accès sécurisé aux propriétés
  const getSafeProperty = (obj, prop, fallback = '') => {
    try {
      return (obj && obj[prop]) ? obj[prop] : fallback;
    } catch {
      return fallback;
    }
  };

  // ✅ Créer ou récupérer la conversation si pas d'ID initial
  useEffect(() => {
    const initializeConversation = async () => {
      if (!conversationId && service && !isCreatingConversation) {
        setIsCreatingConversation(true);
        console.log('🔄 Création/récupération de conversation pour service:', getSafeProperty(service, 'title', 'Service inconnu'));
        console.log('📋 Service complet reçu:');
        console.log('  - service.id:', getSafeProperty(service, 'id', 'Pas d\'ID'));
        console.log('  - service.providerId:', getSafeProperty(service, 'providerId', 'Pas de providerId'));
        console.log('  - service.prestataireId:', getSafeProperty(service, 'prestataireId', 'Pas de prestataireId'));
        console.log('  - service.userId:', getSafeProperty(service, 'userId', 'Pas d\'userId'));
        console.log('  - service entier:', JSON.stringify(service, null, 2));
        
        let providerId = getSafeProperty(service, 'providerId', '') || 
                        getSafeProperty(service, 'prestataireId', '') || 
                        getSafeProperty(service, 'userId', '');
        
        // ✅ Fallback : si pas de providerId, on utilise un ID basé sur le service
        if (!providerId) {
          console.warn('⚠️ Pas de providerId, création d\'un ID de fallback...');
          
          // Créer un ID basé sur les infos du service
          const serviceHash = getSafeProperty(service, 'id', '') || 
                             getSafeProperty(service, 'title', 'unknown')?.replace(/\s+/g, '_') || 
                             'unknown';
          providerId = `fallback_${serviceHash}_${Date.now()}`;
          console.warn('🆘 Utilisation d\'un providerId de fallback:', providerId);
          
          // On peut maintenant continuer avec ce providerId temporaire
        }
        
        console.log('👤 Provider ID final trouvé:', providerId);
        
        if (!providerId) {
          console.error('❌ Impossible de créer un provider ID');
          Alert.alert('Erreur', 'Impossible de contacter le prestataire. Service non valide.');
          setIsCreatingConversation(false);
          return;
        }
        
        try {
          const result = await createConversation(service, providerId);
          
          if (result?.success && result?.conversationId) {
            console.log('✅ Conversation initialisée:', result.conversationId);
            setConversationId(result.conversationId);
          } else {
            console.error('❌ Erreur création conversation:', result?.error);
            Alert.alert('Erreur', result?.error || 'Impossible de créer la conversation');
          }
        } catch (error) {
          if (error.message === "LIMITE_CONVERSATIONS_ATTEINTE") {
            Alert.alert(
              "⭐ Limite atteinte", 
              "Vous avez atteint la limite de 4 conversations par semaine avec votre compte gratuit.\n\nPassez Premium pour des conversations illimitées !",
              [
                { text: "Retour", onPress: () => navigation.goBack(), style: "cancel" },
                { 
                  text: "Devenir Premium", 
                  onPress: () => {
                    navigation.goBack();
                    navigation.navigate("Profil");
                  },
                  style: "default"
                }
              ]
            );
          } else {
            console.error('❌ Erreur création conversation:', error);
            Alert.alert('Erreur', error.message || 'Impossible de créer la conversation');
          }
        }
        setIsCreatingConversation(false);
      }
    };

    initializeConversation();
  }, [conversationId, service, createConversation, isCreatingConversation]);


  // ✅ Marquer comme lu 1 seconde après l'entrée dans la conversation
  useEffect(() => {
    let timeout;
    if (conversationId && markAsRead) {
      timeout = setTimeout(() => {
        markAsRead(conversationId);
      }, 1000); // 1 seconde
    }
    return () => clearTimeout(timeout);
  }, [conversationId, markAsRead]);

  // ✅ Marquer comme lu 1 seconde après que l'écran est mis au focus
  useEffect(() => {
    let timeout;
    const unsubscribe = navigation.addListener('focus', () => {
      if (conversationId && markAsRead) {
        timeout = setTimeout(() => {
          markAsRead(conversationId);
        }, 1000); // 1 seconde
      }
    });
    return () => {
      clearTimeout(timeout);
      unsubscribe();
    };
  }, [navigation, conversationId, markAsRead]);

  // Écouter les messages en temps réel
  useEffect(() => {
    if (!conversationId) return;
    let unsubscribe = () => {};

    const setupListener = async () => {
      try {
        // Defensive check: ensure conversation exists and the current user is a participant
        const convRef = doc(db, 'conversations', conversationId);
        const convSnap = await getDoc(convRef);
        if (!convSnap.exists()) {
          console.warn('⚠️ Conversation introuvable:', conversationId);
          Alert.alert('Conversation introuvable', 'La conversation demandée est introuvable.');
          return;
        }
        const convData = convSnap.data();
        if (!convData?.participants || !Array.isArray(convData.participants) || !convData.participants.includes(user?.id)) {
          console.warn('⚠️ Accès conversation refusé - user non participant', { conversationId, participants: convData?.participants });
          Alert.alert('Accès refusé', 'Vous n\'êtes pas autorisé à accéder à cette conversation.');
          return;
        }

        // 📱 MESSAGES OPTIMISÉS - Avec pagination pour scaler à millions de messages
        const messagesQuery = query(
          collection(db, 'messages'),
          where('conversationId', '==', conversationId),
          orderBy('createdAt', 'desc'), // Plus récent en premier
          limit(100) // Limiter à 100 messages pour performance
        );

        unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
          // Inverser l'ordre car query est DESC mais affichage doit être ASC (ancien → récent)
          const messagesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          
          console.log('💬 Messages reçus:', messagesData.length);
          console.log('💬 Premier message:', messagesData[0]);
          
          // Tri côté client par timestamp ou createdAt (plus ancien au plus récent)
          messagesData.sort((a, b) => {
            const dateA = a.timestamp?.toDate?.() || a.createdAt?.toDate?.() || new Date(0);
            const dateB = b.timestamp?.toDate?.() || b.createdAt?.toDate?.() || new Date(0);
            return dateA - dateB;
          });
          
          // Limiter aux 50 derniers messages après tri
          const limitedMessages = messagesData.slice(-50);
          
          setMessages(limitedMessages);
          console.log('✅ Messages finaux dans state:', limitedMessages.length);
          console.log('✅ Textes des messages:', limitedMessages.map(m => m.text));
          // Auto-scroll vers le bas
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
        }, (err) => {
          console.error('❌ Erreur snapshot messages:', err);
        });
      } catch (err) {
        console.error('❌ Erreur configuration listener messages:', err);
        Alert.alert('Erreur', 'Impossible d\'ouvrir le chat pour le moment.');
      }
    };

    setupListener();

    return () => {
      try { unsubscribe(); } catch (e) {}
    };
  }, [conversationId, db]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    // ✅ Vérifier qu'on a bien une conversation
    if (!conversationId) {
      Alert.alert('Erreur', 'Conversation non initialisée');
      return;
    }

    setIsLoading(true);
    const messageText = newMessage.trim();
    setNewMessage('');

    console.log('📨 Envoi message vers conversation:', conversationId);
    const result = await sendMessage(conversationId, messageText);
    
    if (!result?.success) {
      setNewMessage(messageText);
      Alert.alert('Erreur', result?.error || 'Impossible d\'envoyer le message');
    }
    
    setIsLoading(false);
  };

  const handleCloseChat = () => {
    navigation.goBack();
  };

  const formatTime = (timestamp) => {
    if (!timestamp?.toDate) return '';
    return timestamp.toDate().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Nouveau modèle : récupération des noms uniquement via la conversation et les messages
  // On suppose que le contexte fournit user (moi), otherUser (l'autre), et les messages
  const monNom = user?.name || user?.email?.split('@')[0] || 'Moi';
  // Affiche toujours le nom de l'autre utilisateur (jamais le sien)
  let autreUtilisateurNom = '';
  if (otherUser?.prenom && otherUser?.nom) {
    autreUtilisateurNom = `${otherUser.prenom} ${otherUser.nom}`;
  } else if (otherUser?.nom) {
    autreUtilisateurNom = otherUser.nom;
  } else if (otherUser?.prenom) {
    autreUtilisateurNom = otherUser.prenom;
  } else if (otherUser?.name) {
    autreUtilisateurNom = otherUser.name;
  } else if (otherUser?.email) {
    autreUtilisateurNom = otherUser.email.split('@')[0];
  } else {
    autreUtilisateurNom = 'Utilisateur';
  }
  const myAvatar = monNom.charAt(0).toUpperCase();
  const autreUtilisateurAvatar = autreUtilisateurNom.charAt(0).toUpperCase();

  const renderMessage = ({ item }) => {
    const isMyMessage = item.senderId === user?.id;
    
    // ✅ DÉTERMINER LE NOM DE L'EXPÉDITEUR
    let senderName = '';
    let senderAvatar = '';
    
    if (isMyMessage) {
      senderName = monNom;
      senderAvatar = myAvatar;
    } else {
      senderName = item.senderName || autreUtilisateurNom;
      senderAvatar = senderName.charAt(0).toUpperCase();
    }
    
    return (
      <View style={[
        styles.messageRow,
        isMyMessage ? styles.myMessageRow : styles.otherMessageRow
      ]}>
        {/* Avatar du prestataire à gauche */}
        {!isMyMessage && (
          <Avatar.Text
            size={36}
            label={senderAvatar}
            style={[styles.avatar, styles.otherUserAvatar]}
            labelStyle={styles.avatarLabel}
          />
        )}
        
        {/* Bulle de message */}
        <View style={[
          styles.messageBubble,
          isMyMessage ? styles.myBubble : styles.otherBubble
        ]}>
          <Text style={[
            styles.messageText,
            isMyMessage ? styles.myText : styles.otherText
          ]}>
            {item.text}
          </Text>
          <Text style={[
            styles.timeText,
            isMyMessage ? styles.myTimeText : styles.otherTimeText
          ]}>
            {formatTime(item.timestamp || item.createdAt)}
          </Text>
        </View>

        {/* Mon avatar à droite */}
        {isMyMessage && (
          <Avatar.Text
            size={36}
            label={myAvatar}
            style={[styles.avatar, styles.myAvatar]}
            labelStyle={styles.avatarLabel}
          />
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={Colors.primaryLight} barStyle="light-content" />
      
      {/* Header simple */}
      <View style={styles.header}>
        <SafeAreaView edges={['top']}>
          <View style={styles.headerContent}>
            {/* Bouton retour */}
            <TouchableOpacity onPress={handleCloseChat} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#ffffff" />
            </TouchableOpacity>

            {/* Info utilisateur */}
            <View style={styles.headerInfo}>
              <Text style={styles.headerName}>{autreUtilisateurNom}</Text>
            </View>

            {/* Bouton téléphone */}
            {phoneNumber && (
              <TouchableOpacity onPress={() => setShowPhoneModal(true)} style={styles.phoneButton}>
                <Ionicons name="call" size={24} color="#ffffff" />
              </TouchableOpacity>
            )}

          </View>
        </SafeAreaView>
      </View>

      {/* Modal téléphone */}
      <Modal
        visible={showPhoneModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhoneModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="call" size={40} color={Colors.primary} style={{marginBottom: 16}} />
            <Text style={styles.modalTitle}>Numéro de {autreUtilisateurNom}</Text>
            <Text style={styles.phoneNumber} selectable>+221 {phoneNumber}</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={handleCall} style={styles.callButton}>
                <Ionicons name="call" size={20} color="#ffffff" />
                <Text style={styles.callButtonText}>Appeler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowPhoneModal(false)} style={styles.cancelButton}>
                <Text style={styles.cancelButtonText}>Fermer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.chatContainer}
  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
  keyboardVerticalOffset={0} // Coller l'input au clavier sur toutes les plateformes
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          removeClippedSubviews={Platform.OS === 'android'}
          maxToRenderPerBatch={20}
          windowSize={10}
          initialNumToRender={20}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>💬</Text>
              <Text style={styles.emptySubtext}>
                {/* ✅ AFFICHAGE DU VRAI NOM */}
                Démarrez votre conversation avec {autreUtilisateurNom}
              </Text>
            </View>
          }
        />

        {/* Zone de saisie */}
        <View style={styles.inputArea}>
          <View style={styles.inputContainer}>
            <TextInput
              mode="outlined"
              placeholder={conversationId ? `Écrivez à ${autreUtilisateurNom}...` : 'Chargement...'}
              value={newMessage}
              onChangeText={setNewMessage}
              multiline
              maxLength={500}
              autoComplete="off"
              autoCorrect={false}
              importantForAutofill="no"
              textContentType="none"
              style={styles.textInput}
              contentStyle={styles.inputContent}
              outlineStyle={styles.inputOutline}
              disabled={!conversationId || isCreatingConversation} // ✅ Désactiver si pas de conversation
              theme={{
                colors: {
                  primary: '#2ecc71',
                  outline: '#e0e0e0'
                }
              }}
              right={
                <TextInput.Icon
                  icon="send"
                  onPress={handleSendMessage}
                  disabled={!newMessage.trim() || isLoading || !conversationId || isCreatingConversation}
                  iconColor={newMessage.trim() && conversationId && !isCreatingConversation ? '#2ecc71' : '#bdc3c7'}
                />
              }
              onSubmitEditing={handleSendMessage}
              returnKeyType="send"
              blurOnSubmit={false}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// Les styles restent les mêmes...
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  
  // Header
  header: {
    backgroundColor: Colors.primary,
    elevation: 4,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerInfo: {
    flex: 1,
    alignItems: 'center',
  },
  headerName: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  phoneButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    minWidth: 280,
    maxWidth: '90%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: Colors.textPrimary,
  },
  phoneNumber: {
    fontSize: 22,
    color: Colors.primary,
    fontWeight: 'bold',
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  callButton: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  callButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  cancelButton: {
    backgroundColor: Colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  cancelButtonText: {
    color: Colors.textSecondary,
    fontWeight: 'bold',
    fontSize: 16,
  },

  
  // Chat
  chatContainer: {
    flex: 1,
  },
  messagesList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  messagesContent: {
    paddingVertical: 16,
    flexGrow: 1,
  },
  
  // Messages
  messageRow: {
    flexDirection: 'row',
    marginVertical: 4,
    alignItems: 'flex-end',
  },
  myMessageRow: {
    justifyContent: 'flex-end',
  },
  otherMessageRow: {
    justifyContent: 'flex-start',
  },
  avatar: {
    elevation: 2,
  },
  otherUserAvatar: {
    backgroundColor: '#3498db',
    marginRight: 8,
  },
  myAvatar: {
    backgroundColor: '#2ecc71',
    marginLeft: 8,
  },
  avatarLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  messageBubble: {
    maxWidth: '70%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    elevation: 1,
  },
  myBubble: {
    backgroundColor: '#2ecc71',
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  myText: {
    color: '#ffffff',
  },
  otherText: {
    color: '#2c3e50',
  },
  timeText: {
    fontSize: 12,
    marginTop: 4,
  },
  myTimeText: {
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'right',
  },
  otherTimeText: {
    color: '#95a5a6',
  },
  
  // État vide
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptySubtext: {
    fontSize: 16,
    color: '#7f8c8d',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  
  // Input
  inputArea: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  textInput: {
    backgroundColor: '#ffffff',
    fontSize: 16,
    maxHeight: 120,
  },
  inputContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  inputOutline: {
    borderRadius: 25,
    borderWidth: 1,
  },
});