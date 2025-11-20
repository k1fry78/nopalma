

  import React, { useState, useEffect, useRef } from 'react';
import { useIsFocused } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Alert, 
  StatusBar, 
  Platform,
  Modal, 
  TextInput,
  FlatList,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContextVille';
import Theme, { 
  Colors, 
  Spacing, 
  Typography, 
  CommonStyles
} from '../constants/Theme';
import AppIcon from '../components/AppIcon';

const { width } = Dimensions.get('window');



// ✅ COMPOSANT STAR RATING AMÉLIORÉ




const MessagesScreen = ({ navigation }) => {
  const { conversations = [], user = {}, deleteConversation, publications = [], updateUserRating } = useApp();
  const [freshUser, setFreshUser] = useState(user);
  const isFocused = useIsFocused();

  // État pour le popup premium
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  // Calcul compteur et date de reset pour les gratuits (besoin pour le useEffect suivant)
  const conversationsThisWeek = typeof freshUser?.conversationsThisWeek === 'number' ? freshUser.conversationsThisWeek : (freshUser?.conversationsThisWeek && !isNaN(Number(freshUser.conversationsThisWeek)) ? Number(freshUser.conversationsThisWeek) : 0);

  // Affiche le popup premium si limite atteinte
  useEffect(() => {
    if (!freshUser.isPremium && conversationsThisWeek >= 3) {
      setShowPremiumModal(true);
    } else {
      setShowPremiumModal(false);
    }
  }, [freshUser.isPremium, conversationsThisWeek]);



  // Rafraîchir les données utilisateur depuis Firestore à chaque focus de l'écran
  useEffect(() => {
    let isMounted = true;
    const fetchUser = async () => {
      if (!user?.id) return;
      try {
        const { db, COLLECTIONS } = require('../firebase');
        const { doc, getDoc } = require('firebase/firestore');
        const userRef = doc(db, COLLECTIONS.USERS, user.id);
        const snap = await getDoc(userRef);
        if (snap.exists() && isMounted) {
          setFreshUser({ ...user, ...snap.data() });
        }
      } catch (e) {}
    };
    if (isFocused) {
      fetchUser();
    }
    return () => { isMounted = false; };
  }, [user?.id, isFocused]);

  // Calcul compteur et date de reset pour les gratuits
  // (déjà défini plus haut)
  let weekStart = freshUser?.conversationsWeekStart;
  let resetDate = null;
  if (weekStart) {
    if (typeof weekStart === 'object' && typeof weekStart.toDate === 'function') {
      weekStart = weekStart.toDate();
    } else {
      weekStart = new Date(weekStart);
    }
    resetDate = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  }

  // Pour détecter les nouveaux messages
  const lastMessagesRef = useRef({});

  useEffect(() => {
    if (!user?.id) return;
    // On ne notifie que si on a déjà une référence précédente
    if (Object.keys(lastMessagesRef.current).length > 0) {
      conversations.forEach(conv => {
        // Si le lastMessage a changé ET qu'il y a des messages non lus pour l'utilisateur
        if (
          conv.lastMessage &&
          conv.unreadCount &&
          conv.unreadCount[user.id] > 0 &&
          lastMessagesRef.current[conv.id] !== conv.lastMessage
        ) {
          Notifications.scheduleNotificationAsync({
            content: {
              title: `Nouveau message de ${conv.otherUserName || 'Utilisateur'}`,
              body: conv.lastMessage,
              data: { conversationId: conv.id },
            },
            trigger: null,
          });
        }
      });
    }
    // Met à jour la référence pour la prochaine détection
    const newRef = {};
    conversations.forEach(conv => {
      newRef[conv.id] = conv.lastMessage;
    });
    lastMessagesRef.current = newRef;
  }, [conversations, user?.id]);

  // État pour le modal d'avis
  const [reviewModal, setReviewModal] = useState({ visible: false, targetUser: null, conversationId: null, publicationId: null });
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [givenReviews, setGivenReviews] = useState({}); // { [conversationId]: { rating, text } }

  // Charger les avis donnés depuis le stockage local au démarrage
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem('givenReviews');
        if (stored) setGivenReviews(JSON.parse(stored));
      } catch (e) { /* ignore */ }
    })();
  }, []);
  const isPremium = Boolean(user?.isPremium);

  // Suppression automatique des conversations de plus de 30 jours
  React.useEffect(() => {
    const now = Date.now();
    conversations.forEach(conv => {
      // On suppose que conv.createdAt existe et est un timestamp ou Date
      let createdAt = conv.createdAt;
      if (createdAt) {
        if (typeof createdAt === 'object' && typeof createdAt.toDate === 'function') {
          createdAt = createdAt.toDate();
        } else {
          createdAt = new Date(createdAt);
        }
        if (!isNaN(createdAt.getTime())) {
          const diffDays = (now - createdAt.getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays > 30 && deleteConversation) {
            deleteConversation(conv.id);
          }
        }
      }
    });
  }, [conversations, deleteConversation]);

  // Suppression d'une conversation
  const handleDeleteConversation = (conversationId, otherUserName) => {
    Alert.alert(
      '🗑️ Supprimer la conversation',
      `Voulez-vous vraiment supprimer votre conversation avec ${otherUserName} ?\n\nCette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer', style: 'destructive', onPress: async () => {
            try {
              if (deleteConversation) {
                const result = await deleteConversation(conversationId);
                if (result?.success) {
                  Alert.alert('✅ Supprimé', 'La conversation a été supprimée');
                } else {
                  Alert.alert('❌ Erreur', 'Impossible de supprimer la conversation');
                }
              } else {
                Alert.alert('❌ Erreur', 'Fonction de suppression non disponible');
              }
            } catch (error) {
              Alert.alert('❌ Erreur', 'Une erreur est survenue lors de la suppression');
            }
          }
        }
      ]
    );
  };

  // Tri simple par date (plus récent d'abord)
  const sortedConversations = React.useMemo(() => {
    return [...conversations].sort((a, b) => {
      const aTime = new Date(a.lastMessageTime || 0).getTime();
      const bTime = new Date(b.lastMessageTime || 0).getTime();
      return bTime - aTime;
    });
  }, [conversations]);

  // Fonction pour formater la date et l'heure
  const getFullDateTime = (timestamp) => {
    try {
      if (!timestamp) return 'Pas de date';
      let date;
      // Supporte les timestamps Firestore (objet avec méthode toDate)
      if (typeof timestamp === 'object' && typeof timestamp.toDate === 'function') {
        date = timestamp.toDate();
      } else {
        date = new Date(timestamp);
      }
      if (isNaN(date.getTime())) {
        // Si la date n'est pas valide, afficher la valeur brute du timestamp
        if (typeof timestamp === 'object') {
          return 'TS: ' + JSON.stringify(timestamp);
        }
        return typeof timestamp === 'string' || typeof timestamp === 'number' ? String(timestamp) : 'Date non valide';
      }
      const now = new Date();
      const diffMs = now - date;
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const timeStr = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (diffDays === 0) return `Aujourd'hui à ${timeStr}`;
      if (diffDays === 1) return `Hier à ${timeStr}`;
      if (diffDays < 7) {
        const dayName = date.toLocaleDateString('fr-FR', { weekday: 'long' });
        return `${dayName.charAt(0).toUpperCase() + dayName.slice(1)} à ${timeStr}`;
      }
      const dateStr = date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: diffDays > 365 ? '2-digit' : undefined });
      return `${dateStr} à ${timeStr}`;
    } catch (e) {
      return 'Erreur de date';
    }
  };

  // Compter les messages non lus pour l'utilisateur courant
  const totalUnread = React.useMemo(() => {
    if (!user?.id || !Array.isArray(conversations)) {
      return 0;
    }
    
    const total = conversations.reduce((sum, conv) => {
      // Vérifier que unreadCount existe et est un objet
      if (conv && conv.unreadCount && typeof conv.unreadCount === 'object' && conv.unreadCount !== null) {
        const unreadForUser = Number(conv.unreadCount[user.id]) || 0;
        return sum + unreadForUser;
      }
      return sum;
    }, 0);
    
    // Debug seulement si il y a des messages non lus
    if (total > 0) {
      console.log(`📱 MESSAGES SCREEN - ${total} messages non lus détectés`);
    }
    
    return total;
  }, [conversations, user?.id]);

  // Vérifie si l'utilisateur a déjà donné un avis pour une conversation/publication
  const hasGivenReview = (conv) => {
    return givenReviews[conv.id];
  };

  // Met à jour les avis donnés si la conversation contient un champ myReview (pour compatibilité)
  useEffect(() => {
    const reviews = { ...givenReviews };
    let changed = false;
    conversations.forEach(conv => {
      if (conv.myReview && !reviews[conv.id]) {
        reviews[conv.id] = conv.myReview;
        changed = true;
      }
    });
    if (changed) {
      setGivenReviews(reviews);
      AsyncStorage.setItem('givenReviews', JSON.stringify(reviews));
    }
  }, [conversations]);

  // Soumission de l'avis
  const handleSubmitReview = async () => {
    if (!reviewRating || !reviewModal.targetUser || !reviewModal.publicationId) return;
    setSubmittingReview(true);
    try {
      if (typeof updateUserRating === 'function') {
        const result = await updateUserRating(reviewModal.targetUser.id, reviewModal.publicationId, {
          rating: reviewRating,
          text: reviewText,
          fromUserId: user.id,
          conversationId: reviewModal.conversationId,
        });
        
        // Vérifier si l'opération a échoué
        if (result && !result.success) {
          throw new Error(result.error || "Erreur lors de l'enregistrement de l'avis");
        }
      }
      setGivenReviews(prev => {
        const updated = { ...prev, [reviewModal.conversationId]: { rating: reviewRating, text: reviewText } };
        AsyncStorage.setItem('givenReviews', JSON.stringify(updated));
        return updated;
      });
      setReviewModal({ visible: false, targetUser: null, conversationId: null, publicationId: null });
      setReviewText('');
      setReviewRating(0);
    } catch (e) {
      console.warn('Erreur lors de la soumission de l\'avis:', e.message);
      if (e.message?.includes('déjà noté')) {
        // Sauvegarder quand même localement pour éviter de redemander
        setGivenReviews(prev => {
          const updated = { ...prev, [reviewModal.conversationId]: { rating: reviewRating, text: reviewText } };
          AsyncStorage.setItem('givenReviews', JSON.stringify(updated));
          return updated;
        });
        Alert.alert('Information', 'Vous avez déjà noté cette publication. Votre avis précédent sera conservé.');
      } else {
        Alert.alert('Erreur', e.message || "Impossible d'enregistrer l'avis");
      }
    }
    setSubmittingReview(false);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
      
      {/* Header moderne */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle}>Messages</Text>
          
          <View style={styles.headerRight}>
            {totalUnread > 0 && (
              <View style={styles.totalUnreadBadge}>
                <Text style={styles.totalUnreadText}>{totalUnread}</Text>
              </View>
            )}
            <View style={styles.headerIconContainer}>
              <AppIcon style={styles.headerIcon} />
            </View>
          </View>
        </View>
      </View>

      {/* Popup premium */}
      <Modal
        visible={showPremiumModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPremiumModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="star" size={48} color={Colors.primary} style={{ marginBottom: 16 }} />
            <Text style={styles.modalTitle}>Passez Premium !</Text>
            <Text style={styles.modalText}>
              Vous avez atteint la limite de 3 conversations gratuites cette semaine.
            </Text>
            <TouchableOpacity
              style={styles.premiumButton}
              onPress={() => {
                setShowPremiumModal(false);
                navigation.navigate('Profil');
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.premiumButtonText}>Devenir Premium</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowPremiumModal(false)} style={styles.closeModal}>
              <Text style={styles.closeModalText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Section info avec design moderne */}
      <View style={styles.infoSection}>
        {!freshUser.isPremium && (
          <View style={styles.limitCard}>
            <View style={styles.limitCardContent}>
              <Ionicons name="chatbubbles" size={20} color={Colors.primary} />
              <Text style={styles.limitText}>
                {conversationsThisWeek}/3 conversations cette semaine
              </Text>
            </View>
            {resetDate && (
              <Text style={styles.resetText}>
                Limite remise à zéro le {resetDate.toLocaleDateString()}
              </Text>
            )}
          </View>
        )}
        
        {totalUnread > 0 && (
          <View style={styles.notificationCard}>
            <View style={styles.notificationContent}>
              <Ionicons name="notifications" size={20} color="#e74c3c" />
              <Text style={styles.notificationText}>
                {totalUnread} message{totalUnread > 1 ? 's' : ''} non lu{totalUnread > 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        )}
      </View>
      {/* Liste des conversations */}
      <View style={styles.conversationsContainer}>
        {sortedConversations.length > 0 ? (
          <FlatList
            data={sortedConversations}
            keyExtractor={(item) => item.id}
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            windowSize={5}
            initialNumToRender={10}
            updateCellsBatchingPeriod={50}
            showsVerticalScrollIndicator={false}
            renderItem={({ item: conv }) => {
            // ✅ CORRECTION: Vérification robuste des messages non lus
            const unread = (conv && conv.unreadCount && typeof conv.unreadCount === 'object' && conv.unreadCount !== null)
              ? (Number(conv.unreadCount[user?.id]) || 0)
              : 0;
            const isUnread = unread > 0;
            
            // Nom de l'utilisateur
            const otherUserName = conv.otherUserName || 'Utilisateur';
            
            // Recherche de la publication liée pour obtenir le vrai sujet
            let publication = null;
            if (conv.serviceId || conv.publicationId) {
              publication = publications.find(pub => 
                pub.id === conv.serviceId || pub.id === conv.publicationId
              );
            }
            
            // Titre de la publication avec recherche exhaustive
            let publicationTitle = '';
            let serviceIcon = 'chatbubble-outline';
            
            // Recherche du titre dans différents champs possibles
            if (publication?.title && publication.title.trim()) {
              publicationTitle = publication.title;
            } else if (publication?.subject && publication.subject.trim()) {
              publicationTitle = publication.subject;
            } else if (conv.publicationTitle && conv.publicationTitle.trim()) {
              publicationTitle = conv.publicationTitle;
            } else if (conv.subject && conv.subject.trim()) {
              publicationTitle = conv.subject;
            } else if (conv.publication?.title && conv.publication.title.trim()) {
              publicationTitle = conv.publication.title;
            } else if (conv.publication?.subject && conv.publication.subject.trim()) {
              publicationTitle = conv.publication.subject;
            } else {
              // En dernier recours, essayer de deviner depuis le type de publication ou autre info
              if (publication?.type) {
                publicationTitle = `Service de ${publication.type}`;
              } else if (publication?.category) {
                publicationTitle = publication.category;
              } else {
                publicationTitle = 'Discussion';
              }
            }
            
            // Déterminer l'icône basée sur le titre du service
            if (publicationTitle.toLowerCase().includes('ménage')) {
              serviceIcon = 'home-outline';
            } else if (publicationTitle.toLowerCase().includes('cuisine') || publicationTitle.toLowerCase().includes('repas')) {
              serviceIcon = 'restaurant-outline';
            } else if (publicationTitle.toLowerCase().includes('garde') || publicationTitle.toLowerCase().includes('enfant')) {
              serviceIcon = 'people-outline';
            } else if (publicationTitle.toLowerCase().includes('jardinage')) {
              serviceIcon = 'leaf-outline';
            } else if (publicationTitle.toLowerCase().includes('réparation') || publicationTitle.toLowerCase().includes('bricolage')) {
              serviceIcon = 'build-outline';
            }
            
            return (
              <TouchableOpacity
                style={[
                  styles.conversationCard,
                  isUnread && styles.unreadCard
                ]}
                onPress={() => navigation.navigate('Chat', {
                  conversationId: conv.id,
                  otherUserName: otherUserName,
                  otherUser: conv.otherUser || null
                })}
                activeOpacity={0.7}
              >
                {/* Indicateur visuel pour messages non lus */}
                {isUnread && (
                  <View style={styles.unreadIndicatorSide} />
                )}
                {/* Header de la conversation */}
                <View style={[
                  styles.conversationHeader,
                  isUnread && styles.unreadCardHeader
                ]}>
                  <View style={styles.avatarContainer}>
                    {isUnread && (
                      <View style={styles.unreadBadge}>
                        <View style={styles.unreadIndicator} />
                        <Text style={styles.unreadBadgeText}>{unread}</Text>
                      </View>
                    )}
                  </View>
                  
                  <View style={styles.conversationInfo}>
                    <Text style={[
                      styles.userName,
                      isUnread && styles.unreadUserName
                    ]}>
                      {otherUserName}
                    </Text>
                    <Text style={styles.conversationTime}>
                      {getFullDateTime(conv.lastMessageTime)}
                    </Text>
                  </View>
                  
                  <TouchableOpacity
                    onPress={() => handleDeleteConversation(conv.id, otherUserName)}
                    style={styles.deleteButton}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="trash-outline" size={20} color={Colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                
                {/* Sujet de la conversation avec localisation */}
                <View style={styles.subjectContainer}>
                  <View style={styles.subjectInfo}>
                    <Text style={[
                      styles.conversationSubject,
                      isUnread && styles.unreadSubject
                    ]} numberOfLines={2}>
                      {publicationTitle}
                    </Text>
                    {(publication?.location || conv.location) && (
                      <View style={styles.locationRow}>
                        <Ionicons name="location-outline" size={14} color={Colors.textSecondary} />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {publication?.location || conv.location}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
                
                {/* Footer avec bouton d'avis plus petit */}
                {!hasGivenReview(conv) && (
                  <View style={styles.conversationFooter}>
                    <TouchableOpacity
                      onPress={() => setReviewModal({
                        visible: true,
                        targetUser: conv.otherUser,
                        conversationId: conv.id,
                        publicationId: conv.serviceId || conv.publicationId
                      })}
                      style={styles.reviewButton}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="star-outline" size={12} color={Colors.primary} />
                      <Text style={styles.reviewButtonText}>Avis</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={() => (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={64} color={Colors.textSecondary} />
              <Text style={styles.emptyTitle}>Aucune conversation</Text>
              <Text style={styles.emptyText}>
                Vous n'avez pas encore de messages
              </Text>
              <TouchableOpacity
                style={styles.discoverButton}
                onPress={() => navigation?.navigate?.('Accueil')}
                activeOpacity={0.7}
              >
                <Ionicons name="home" size={20} color="#ffffff" style={{marginRight: 8}} />
                <Text style={styles.discoverButtonText}>Découvrir les services</Text>
              </TouchableOpacity>
            </View>
          )}
          />
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="chatbubbles-outline" size={64} color={Colors.textSecondary} />
            <Text style={styles.emptyTitle}>Aucune conversation</Text>
            <Text style={styles.emptyText}>
              Vous n'avez pas encore de messages
            </Text>
            <TouchableOpacity
              style={styles.discoverButton}
              onPress={() => navigation?.navigate?.('Accueil')}
              activeOpacity={0.7}
            >
              <Ionicons name="home" size={20} color="#ffffff" style={{marginRight: 8}} />
              <Text style={styles.discoverButtonText}>Découvrir les services</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Modal d'avis moderne */}
      <Modal
        visible={reviewModal.visible}
        animationType="slide"
        transparent
        onRequestClose={() => setReviewModal({ visible: false, targetUser: null, conversationId: null, publicationId: null })}
      >
        <View style={styles.reviewModalOverlay}>
          <View style={styles.reviewModalContent}>
            <View style={styles.reviewModalHeader}>
              <Text style={styles.reviewModalTitle}>Donner un avis</Text>
              <TouchableOpacity
                onPress={() => setReviewModal({ visible: false, targetUser: null, conversationId: null, publicationId: null })}
                style={styles.reviewModalClose}
              >
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            
            <Text style={styles.reviewUserText}>
              À propos de : <Text style={styles.reviewUserName}>
                {reviewModal.targetUser?.nom || reviewModal.targetUser?.name || reviewModal.targetUser?.prenom || 'Utilisateur'}
              </Text>
            </Text>
            
            <Text style={styles.reviewRatingLabel}>Note :</Text>
            <View style={styles.ratingContainer}>
              {[1,2,3,4,5].map(star => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setReviewRating(star)}
                  style={styles.starButton}
                  activeOpacity={0.7}
                >
                  <Ionicons 
                    name={reviewRating >= star ? 'star' : 'star-outline'} 
                    size={32} 
                    color={reviewRating >= star ? '#FFD700' : Colors.border} 
                  />
                </TouchableOpacity>
              ))}
            </View>
            
            <View style={styles.reviewModalButtons}>
              <TouchableOpacity
                onPress={() => setReviewModal({ visible: false, targetUser: null, conversationId: null, publicationId: null })}
                style={styles.reviewCancelButton}
                disabled={submittingReview}
                activeOpacity={0.7}
              >
                <Text style={styles.reviewCancelButtonText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmitReview}
                style={[styles.reviewSubmitButton, (!reviewRating || submittingReview) && styles.reviewSubmitButtonDisabled]}
                disabled={submittingReview || !reviewRating}
                activeOpacity={0.7}
              >
                {submittingReview ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.reviewSubmitButtonText}>Valider</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  
  // Header moderne
  header: {
    backgroundColor: Colors.primary,
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    ...Typography.h3,
    color: "#ffffff",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 16,
  },
  headerIconContainer: {
    width: 60,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIcon: {
    width: '90%',
    height: '90%',
    maxWidth: 50,
    maxHeight: 50,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalUnreadBadge: {
    backgroundColor: '#e74c3c',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    elevation: 3,
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  totalUnreadText: {
    ...Typography.caption,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  
  // Section info moderne
  infoSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.background,
  },
  limitCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  limitCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  limitText: {
    ...Typography.body2,
    color: Colors.text,
    fontWeight: '500',
  },
  resetText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 8,
  },
  notificationCard: {
    backgroundColor: '#fff5f5',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#ffebee',
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  notificationText: {
    ...Typography.body2,
    color: '#e74c3c',
    fontWeight: '600',
  },
  
  // Modal premium
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    maxWidth: '90%',
    width: 320,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.primary,
    marginBottom: 12,
  },
  modalText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  premiumButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    marginBottom: 12,
  },
  premiumButtonText: {
    ...Typography.button,
    color: '#ffffff',
  },
  closeModal: {
    padding: 8,
  },
  closeModalText: {
    ...Typography.body2,
    color: Colors.textSecondary,
  },
  
  // Container conversations
  conversationsContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  
  // Cartes de conversation modernes avec fond cohérent
  conversationCard: {
    backgroundColor: Colors.surface, // Même fond que les autres cartes
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  unreadCard: {
    borderColor: Colors.border, // Même bordure que les autres cartes
    backgroundColor: '#f8fbff', // Fond bleu très léger
    shadowColor: '#3498db',
    shadowOpacity: 0.15, // Ombre plus subtile
    elevation: 5,
    borderWidth: 2, // Bordure normale
    // Pas de transform - même taille que les autres cartes
  },
  
  // Header de conversation
  conversationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: Colors.background + "40",
  },
  unreadCardHeader: {
    backgroundColor: '#f0f7ff', // Fond bleu très léger
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 0,
  },
  unreadBadge: {
    backgroundColor: '#3498db', // Bleu plus doux
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: '#ffffff',
    marginRight: 16,
    position: 'relative',
    shadowColor: '#3498db',
    shadowOffset: { width: 0, height: 2 }, // Ombre plus subtile
    shadowOpacity: 0.25, // Moins intense
    shadowRadius: 4, // Plus petit
    elevation: 3, // Moins d'élévation
    minWidth: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    ...Typography.caption,
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 10,
  },
  unreadIndicator: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 5, // Plus petit
    height: 5,
    backgroundColor: '#5dade2', // Bleu plus clair
    borderRadius: 2.5,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  unreadIndicatorSide: {
    position: 'absolute',
    top: 20,
    right: 8,
    width: 6, // Plus petit
    height: 6,
    backgroundColor: '#3498db', // Bleu doux
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#ffffff',
    shadowColor: '#3498db',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3, // Moins intense
    shadowRadius: 1,
    elevation: 1, // Très subtil
  },
  conversationInfo: {
    flex: 1,
  },
  userName: {
    ...Typography.h4,
    color: Colors.text,
    marginBottom: 4,
  },
  unreadUserName: {
    color: '#2980b9', // Bleu plus foncé mais doux
    fontWeight: '600', // Moins gras
  },
  conversationTime: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  deleteButton: {
    padding: 8,
  },
  
  // Sujet de conversation
  subjectContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  subjectInfo: {
    flex: 1,
  },
  conversationSubject: {
    ...Typography.body1,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 8,
    lineHeight: 22,
  },
  unreadSubject: {
    color: '#2980b9', // Même bleu doux
    fontWeight: '600', // Moins gras
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flex: 1,
  },
  
  // Footer conversation
  conversationFooter: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: Colors.background + "20",
    borderTopWidth: 1,
    borderTopColor: Colors.border + "40",
    alignItems: 'flex-end',
  },
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.primary,
    gap: 3,
  },
  reviewButtonText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
    fontSize: 10,
  },
  
  // Empty state
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.textSecondary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  discoverButton: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    elevation: 2,
  },
  discoverButtonText: {
    ...Typography.button,
    color: '#ffffff',
  },

  // Modal d'avis moderne
  reviewModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  reviewModalContent: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  reviewModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  reviewModalTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  reviewModalClose: {
    padding: 4,
  },
  reviewUserText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  reviewUserName: {
    color: Colors.text,
    fontWeight: 'bold',
  },
  reviewRatingLabel: {
    ...Typography.body2,
    color: Colors.text,
    fontWeight: '600',
    marginBottom: 12,
  },
  ratingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  starButton: {
    padding: 4,
  },
  reviewTextInput: {
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    minHeight: 80,
    ...Typography.body2,
    color: Colors.text,
    textAlignVertical: 'top',
  },
  reviewModalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  reviewCancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  reviewCancelButtonText: {
    ...Typography.button,
    color: Colors.textSecondary,
  },
  reviewSubmitButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    minWidth: 80,
    alignItems: 'center',
  },
  reviewSubmitButtonDisabled: {
    backgroundColor: Colors.textSecondary,
    opacity: 0.6,
  },
  reviewSubmitButtonText: {
    ...Typography.button,
    color: '#ffffff',
  },
});

export default MessagesScreen;
