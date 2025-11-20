// screens/ServiceDetailScreen.js
import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Alert, Linking, StatusBar, Platform, TouchableOpacity, Dimensions } from 'react-native';
import { Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContextVille';
import { Colors, Spacing, Typography, CommonStyles, CategoryColors } from '../constants/Theme';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

const { width } = Dimensions.get("window");

const getSafeValue = (obj, key, fallback = '') => {
  try {
    if (!obj || typeof obj !== 'object' || obj === null) return fallback;
    
    // Support des clés avec notation point (ex: 'prestataireInfo.nom')
    if (key.includes('.')) {
      const keys = key.split('.');
      let value = obj;
      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = value[k];
        } else {
          return fallback;
        }
      }
      return value !== null && value !== undefined ? String(value) : fallback;
    }
    
    // Support des clés simples
    if (!(key in obj)) return fallback;
    const value = obj[key];
    return value !== null && value !== undefined ? String(value) : fallback;
  } catch {
    return fallback;
  }
};

export default function ServiceDetailScreen({ route, navigation }) {
  const { publication: service } = route.params;
  const { user, usersMap } = useApp();
  const [isFavorite, setIsFavorite] = useState(false);
  const [userRating, setUserRating] = useState({ moyenne: 0, nombreAvis: 0 });
  const [isLoadingRating, setIsLoadingRating] = useState(true);

  // ✅ DEBUG COMPLET: Tracer les données reçues et leur source
  console.log('📄 SERVICE DETAIL - Données reçues depuis navigation:', {
    routeParams: route.params,
    hasService: !!service,
    serviceId: service?.id,
    serviceTitle: service?.title,
    serviceUserId: service?.userId,
    serviceClientId: service?.clientId,
    serviceKeys: service ? Object.keys(service).sort() : [],
    usersMapSize: Object.keys(usersMap || {}).length
  });
  
  console.log('🔍 Debug ServiceDetailScreen - service reçu:', service);
  console.log('🔍 Debug ServiceDetailScreen - usersMap:', Object.keys(usersMap || {}));
  const [contactsUsed, setContactsUsed] = useState(0);
  const [maxContacts, setMaxContacts] = useState(3);

  // Utiliser une clé unique par utilisateur pour le compteur de contacts
  const getContactCounterKey = () => {
    return user?.id ? `contactCounter_${user.id}` : 'contactCounter_default';
  };

  useEffect(() => {
    const loadContactCounter = async () => {
      try {
        const key = getContactCounterKey();
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          setContactsUsed(parsed.contactsUsed || 0);
        }
      } catch (e) {
        setContactsUsed(0);
      }
    };
    loadContactCounter();
    // Recharger à chaque changement d'utilisateur
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Utiliser la même logique que SearchResultsScreen
  const item = service; // Renommer pour cohérence avec SearchResultsScreen
  
  // ✅ SÉCURITÉ: Vérification complète des données utilisateur  
  const userId = item.userId || item.clientId || "";
  const itemUser = userId ? usersMap[userId] : null;
  
  // ✅ DEBUG: Log pour tracer les problèmes
  if (!userId) {
    console.warn('⚠️ ServiceDetailScreen: Publication sans userId:', { id: item.id, title: item.title });
  }
  if (userId && !itemUser) {
    console.warn('⚠️ ServiceDetailScreen: Utilisateur non trouvé dans usersMap:', { userId, publicationId: item.id });
  }
  
  // Logique premium : publication premium si l'utilisateur a un compte premium
  const isUserPremium = itemUser?.isPremium || false;
  const isPremium = isUserPremium; // Publication premium = utilisateur premium
  
  const safeService = {
    id: item.id || Math.random().toString(),
    title: item.title || 'Service',
    description: item.description || '',
    category: item.category || 'Autre',
    type: item.type || 'cherche',
    price: item.price || '',
    isPremium: isPremium,
    userId: item.userId || '',
    location: item.location || '',
    phone: item.phone || '',
    email: item.email || '',
  };
  
  console.log('🔍 Debug safeService:', safeService);
  console.log('🔍 Debug itemUser:', itemUser);
  
  // Trouver l'auteur dans usersMap - même logique que SearchResultsScreen
  let auteur = "Auteur inconnu";
  let localisation = item.location || "Non spécifié";
  
  if (itemUser) {
    auteur = itemUser.nom || itemUser.name || itemUser.firstName + " " + itemUser.lastName || "Utilisateur";
    console.log('🔍 Debug auteur trouvé:', auteur);
  } else if (item.prestataire) {
    auteur = item.prestataire;
    console.log('🔍 Debug auteur fallback:', auteur);
  }
  
  console.log('🔍 Debug final - auteur:', auteur, 'localisation:', localisation);

  // Récupération des avis depuis Firebase, comme dans ProfilScreen
  useEffect(() => {
    const fetchUserRating = async () => {
      setIsLoadingRating(true);
      let moyenne = 0;
      let nombreAvis = 0;
      
      // ✅ SÉCURITÉ: Utiliser la variable userId sécurisée
      const authorId = userId;
      console.log('🔍 Debug avis - authorId:', authorId);
      
      if (!authorId) {
        console.log('🔍 Pas d\'authorId trouvé');
        setUserRating({ moyenne: 0, nombreAvis: 0 });
        setIsLoadingRating(false);
        return;
      }
      
      try {
        // Récupérer les avis depuis Firebase, comme dans ProfilScreen
        const reviewsQuery = query(
          collection(db, 'reviews'), 
          where('userId', '==', authorId)
        );
        const reviewsSnapshot = await getDocs(reviewsQuery);
        
        console.log('🔍 Reviews trouvés dans Firebase:', reviewsSnapshot.docs.length);
        
        if (!reviewsSnapshot.empty) {
          const reviews = reviewsSnapshot.docs.map(doc => doc.data());
          nombreAvis = reviews.length;
          
          if (nombreAvis > 0) {
            const totalRating = reviews.reduce((sum, review) => {
              const rating = Number(review.rating) || 0;
              console.log('🔍 Rating individual:', rating);
              return sum + rating;
            }, 0);
            
            moyenne = totalRating / nombreAvis;
            console.log('🔍 Calcul final:', { totalRating, nombreAvis, moyenne });
          }
        }
        
        console.log('🔍 Résultat final Firebase:', { moyenne, nombreAvis });
        
        // Fallback vers usersMap si pas d'avis dans Firebase
        if (nombreAvis === 0 && usersMap && usersMap[authorId]) {
          const userData = usersMap[authorId];
          if (userData.averageRating > 0) {
            moyenne = userData.averageRating;
            nombreAvis = userData.totalReviews || 0;
            console.log('🔍 Fallback usersMap:', { moyenne, nombreAvis });
          }
        }
        
      } catch (error) {
        console.error('❌ Erreur récupération avis:', error);
        // Fallback vers usersMap en cas d'erreur
        if (usersMap && usersMap[authorId]) {
          const userData = usersMap[authorId];
          if (userData.averageRating > 0) {
            moyenne = userData.averageRating;
            nombreAvis = userData.totalReviews || 0;
          }
        }
      }
      
      setUserRating({ moyenne, nombreAvis });
      setIsLoadingRating(false);
    };
    
    fetchUserRating();
  }, [userId]); // ✅ SÉCURITÉ: Utiliser la variable userId sécurisée



  const getInitials = (name) => {
    try {
      const safeName = getSafeValue({ name }, 'name', 'U');
      return safeName
        .split(' ')
        .map(word => word[0] || 'U')
        .join('')
        .toUpperCase()
        .substring(0, 2);
    } catch {
      return 'U';
    }
  };

  // ✅ FONCTION POUR AFFICHER LES ÉTOILES BASÉES SUR LA VRAIE NOTE
  const renderStars = (rating) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    // Étoiles pleines
    for (let i = 0; i < fullStars; i++) {
      stars.push(
        <Ionicons key={`full-${i}`} name="star" size={14} color="#FFD700" />
      );
    }
    
    // Étoile à moitié
    if (hasHalfStar) {
      stars.push(
        <Ionicons key="half" name="star-half" size={14} color="#FFD700" />
      );
    }
    
    // Étoiles vides
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    for (let i = 0; i < emptyStars; i++) {
      stars.push(
        <Ionicons key={`empty-${i}`} name="star-outline" size={14} color="#FFD700" />
      );
    }
    
    return stars;
  };

  // Crée une conversation (si besoin) et redirige vers la liste des messages (logique RechercheScreen)
  const { createConversation } = useApp();
  const handleContact = async () => {
    // ✅ SÉCURITÉ: Utiliser la variable userId sécurisée
    const otherUserId = userId;
    if (!otherUserId || otherUserId === user?.id) {
      Alert.alert("Erreur", "Impossible de contacter cet utilisateur.");
      return;
    }
    try {
      const result = await createConversation(item, otherUserId);
      if (result && result.success) {
        navigation.navigate("Messages");
      } else {
        Alert.alert("Erreur", result?.error || "Impossible de créer la conversation.");
      }
    } catch (e) {
      if (e.message === "LIMITE_CONVERSATIONS_ATTEINTE") {
        Alert.alert(
          "⭐ Limite atteinte", 
          "Vous avez atteint la limite de 4 conversations par semaine avec votre compte gratuit.\n\nPassez Premium pour des conversations illimitées !",
          [
            { text: "Plus tard", style: "cancel" },
            { 
              text: "Devenir Premium", 
              onPress: () => navigation.navigate("Profil"),
              style: "default"
            }
          ]
        );
      } else {
        Alert.alert("Erreur", e.message || "Impossible de créer la conversation.");
      }
    }
  };

  const handleCall = () => {
    try {
      // ✅ SÉCURITÉ: Utiliser la variable userId sécurisée pour vérifier l'auto-appel
      const authorId = userId;
      if (user?.id === authorId) {
        Alert.alert(
          'Impossible de s\'appeler',
          'Vous ne pouvez pas vous appeler vous-même.',
          [{ text: 'OK', style: 'default' }]
        );
        return;
      }
      if (item.phone) {
        const phoneUrl = `tel:${item.phone}`;
        Linking.canOpenURL(phoneUrl).then(supported => {
          if (supported) {
            Linking.openURL(phoneUrl);
          } else {
            Alert.alert('Erreur', 'Impossible d\'ouvrir l\'application téléphone');
          }
        });
      } else {
        Alert.alert('Téléphone non disponible', 'Aucun numéro de téléphone renseigné pour ce prestataire');
      }
    } catch (error) {
  // ...
      Alert.alert('Erreur', 'Impossible d\'appeler le prestataire');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
      
      {/* Header moderne - même style que SearchResultsScreen */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle}>Détail du service</Text>
          
          <TouchableOpacity 
            style={styles.favoriteButton}
            onPress={() => setIsFavorite(!isFavorite)}
            activeOpacity={0.7}
          >
            <Ionicons 
              name={isFavorite ? 'heart' : 'heart-outline'} 
              size={24} 
              color={isFavorite ? '#ff6b6b' : '#ffffff'} 
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero Section - Publication Card moderne */}
        <View style={styles.heroSection}>
          <View style={[
            styles.publicationCard,
            safeService.isPremium && styles.premiumCard
          ]}>
            
            {/* Header Section */}
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.categoryBadge, { backgroundColor: CategoryColors[safeService.category] || Colors.primary }]}>
                  <Text style={styles.categoryText}>{safeService.category}</Text>
                </View>
                <Text style={styles.publishDate}>
                  Publié récemment
                </Text>
              </View>
              
              {/* Premium Badge */}
              {safeService.isPremium && (
                <View style={styles.simplePremiumBadge}>
                  <Ionicons name="star" size={16} color="#FFD700" />
                  <Text style={styles.simplePremiumText}>Premium</Text>
                </View>
              )}
            </View>

            {/* Content Section */}
            <View style={styles.cardContent}>
              {/* Nom de l'utilisateur */}
              <View style={styles.userSection}>
                <View style={styles.userNameContainer}>
                  <Text style={styles.userNameText}>
                    {auteur}
                  </Text>
                </View>
              </View>

              <Text style={styles.publicationTitle}>{safeService.title}</Text>
              
              {safeService.description && (
                <Text style={styles.publicationDescription}>
                  {safeService.description}
                </Text>
              )}
            </View>

            {/* Footer Section */}
            <View style={styles.cardFooter}>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={18} color={Colors.primary} />
                <Text style={styles.locationText}>{localisation}</Text>
              </View>
              
              {safeService.price && (
                <View style={styles.priceContainer}>
                  <Text style={styles.priceText}>
                    {safeService.price} FCFA
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Sections d'informations */}
        <View style={styles.infoSections}>
          
          {/* Section Avis */}
          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Ionicons name="star-outline" size={20} color={Colors.primary} />
              <Text style={styles.infoTitle}>Avis et évaluations</Text>
            </View>
            <View style={styles.ratingContainer}>
              <View style={styles.stars}>
                {isLoadingRating ? (
                  <Text style={styles.loadingRatingText}>Chargement...</Text>
                ) : userRating.nombreAvis > 0 ? (
                  renderStars(userRating.moyenne)
                ) : (
                  <Text style={styles.noRatingText}>Aucun avis pour le moment</Text>
                )}
              </View>
              <Text style={styles.ratingText}>
                {isLoadingRating ? '...' : 
                 userRating.nombreAvis > 0 ? 
                 `${userRating.moyenne.toFixed(1)} (${userRating.nombreAvis} avis)` : 
                 'Soyez le premier à laisser un avis'}
              </Text>
            </View>
          </View>

          {/* Section Contact si disponible */}
          {(safeService.phone || safeService.email) && (
            <View style={styles.infoCard}>
              <View style={styles.infoHeader}>
                <Ionicons name="call-outline" size={20} color={Colors.primary} />
                <Text style={styles.infoTitle}>Informations de contact</Text>
              </View>
              {safeService.phone && (
                <View style={styles.contactItem}>
                  <Ionicons name="call" size={16} color={Colors.primary} />
                  <Text style={styles.contactText}>{safeService.phone}</Text>
                </View>
              )}
              {safeService.email && (
                <View style={styles.contactItem}>
                  <Ionicons name="mail" size={16} color={Colors.primary} />
                  <Text style={styles.contactText}>{safeService.email}</Text>
                </View>
              )}
            </View>
          )}

          {/* Section Type de service */}
          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Ionicons name="briefcase-outline" size={20} color={Colors.primary} />
              <Text style={styles.infoTitle}>Type de service</Text>
            </View>
            <View style={styles.serviceTypeContainer}>
              <View style={[
                styles.serviceTypeBadge,
                { backgroundColor: safeService.type === "propose" ? "#E67E22" : "#27ae60" }
              ]}>
                <Text style={styles.serviceTypeText}>
                  {safeService.type === "propose" ? "Offre de travail" : "Recherche de travail"}
                </Text>
              </View>
            </View>
          </View>
        </View>

      </ScrollView>

      {/* Boutons d'action fixes en bas - ✅ SÉCURITÉ: Utiliser userId sécurisée et vérifier qu'il existe */}
      {user?.id !== userId && userId && (
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.messageButton}
            onPress={handleContact}
            activeOpacity={0.8}
          >
            <Ionicons name="chatbubble-ellipses" size={20} color="#ffffff" />
            <Text style={styles.messageButtonText}>Message</Text>
          </TouchableOpacity>
          
          {safeService.phone && (
            <TouchableOpacity
              style={styles.callButton}
              onPress={handleCall}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={20} color="#ffffff" />
              <Text style={styles.callButtonText}>Appeler</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  favoriteButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },

  // Hero Section
  heroSection: {
    marginTop: 16,
    marginBottom: 20,
  },

  // Publication Card - Same style as SearchResultsScreen
  publicationCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 0,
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
    position: "relative",
    overflow: "hidden",
  },
  premiumCard: {
    borderColor: "#FFD700",
    shadowColor: "#FFD700",
    shadowOpacity: 0.3,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: Colors.background + "40",
    marginTop: 0,
  },
  cardHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  publishDate: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontSize: 12,
  },

  simplePremiumBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 215, 0, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FFD700",
    gap: 4,
  },
  simplePremiumText: {
    ...Typography.caption,
    color: "#FFD700",
    fontWeight: "600",
    fontSize: 10,
  },

  categoryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  categoryText: {
    ...Typography.caption,
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 11,
  },

  cardContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  userSection: {
    marginBottom: 16,
  },
  userNameContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  userNameText: {
    ...Typography.body2,
    color: Colors.text,
    fontWeight: "600",
    flex: 1,
  },

  publicationTitle: {
    ...Typography.h2,
    color: Colors.text,
    marginBottom: 12,
    lineHeight: 28,
    fontSize: 22,
  },
  publicationDescription: {
    ...Typography.body2,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: 0,
  },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: Colors.background + "20",
    borderTopWidth: 1,
    borderTopColor: Colors.border + "40",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 6,
  },
  locationText: {
    ...Typography.body2,
    color: Colors.text,
    fontWeight: "500",
  },
  priceContainer: {
    alignItems: "flex-end",
  },
  priceText: {
    ...Typography.body1,
    color: Colors.primary,
    fontWeight: "600",
    fontSize: 16,
  },

  // Info Sections
  infoSections: {
    marginBottom: 100,
  },
  infoCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  infoTitle: {
    ...Typography.h3,
    color: Colors.text,
    fontSize: 16,
  },

  // Rating
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  stars: {
    flexDirection: 'row',
    marginRight: 8,
  },
  ratingText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  loadingRatingText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  noRatingText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },

  // Contact
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  contactText: {
    ...Typography.body2,
    color: Colors.text,
    marginLeft: 8,
    fontWeight: '500',
  },

  // Service Type
  serviceTypeContainer: {
    alignItems: "flex-start",
  },
  serviceTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  serviceTypeText: {
    ...Typography.caption,
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 12,
  },

  // Action Buttons
  actionButtons: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    padding: 16,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 12,
  },
  messageButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  messageButtonText: {
    ...Typography.button,
    color: "#ffffff",
    fontWeight: "600",
  },
  callButton: {
    flex: 1,
    backgroundColor: "#27ae60",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  callButtonText: {
    ...Typography.button,
    color: "#ffffff",
    fontWeight: "600",
  },
});