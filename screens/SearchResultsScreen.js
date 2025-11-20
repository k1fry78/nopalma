import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  TextInput,
  Dimensions,
  Platform,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../contexts/AppContextVille";
import { collection, query, where, orderBy, limit, startAfter, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import Theme, {
  Colors,
  Spacing,
  Typography,
  CommonStyles,
  CategoryColors,
} from "../constants/Theme";
import senegalCities from "../utils/senegalCities";
import AppIcon from "../components/AppIcon";


const { width } = Dimensions.get("window");

export default function SearchResultsScreen({ navigation, route }) {
  const { usersMap } = useApp();
  const { filters } = route.params;
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [publications, setPublications] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const ITEMS_PER_PAGE = 10;

  // Fonction pour calculer la distance entre deux points
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Rayon de la Terre en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Fonction pour charger les publications depuis Firestore avec pagination et filtres
  // Correction : filtrer type/category côté Firestore, localisation/distance côté client
  const loadPublications = useCallback(async (page = 1, additionalSearchText = "") => {
    setLoading(true);
    try {
      let constraints = [];
      if (filters.type) constraints.push(where("type", "==", filters.type));
      if (filters.category && filters.category !== "") constraints.push(where("category", "==", filters.category));
      constraints.push(orderBy("createdAt", "desc"));
      constraints.push(limit(50)); // Charger un batch plus large pour filtrer côté client
      const q = query(collection(db, "publications"), ...constraints);
      const snapshot = await getDocs(q);
      let pubs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Recherche textuelle côté client (si searchText)
      const searchQ = additionalSearchText || searchText;
      if (searchQ && searchQ.trim() !== "") {
        const searchLower = searchQ.toLowerCase();
        pubs = pubs.filter(pub =>
          (pub.title && pub.title.toLowerCase().includes(searchLower)) ||
          (pub.description && pub.description.toLowerCase().includes(searchLower)) ||
          (pub.location && pub.location.toLowerCase().includes(searchLower))
        );
      }
      // Filtre localisation/distance côté client
      if (filters.city && filters.maxDistance) {
        const userCity = senegalCities.find(city =>
          city.name.toLowerCase() === filters.city.toLowerCase() ||
          city.name.toLowerCase().includes(filters.city.toLowerCase()) ||
          filters.city.toLowerCase().includes(city.name.toLowerCase())
        );
        if (userCity) {
          pubs = pubs.filter(pub => {
            if (pub.latitude && pub.longitude) {
              const R = 6371;
              const dLat = (pub.latitude - userCity.latitude) * Math.PI / 180;
              const dLon = (pub.longitude - userCity.longitude) * Math.PI / 180;
              const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(userCity.latitude * Math.PI / 180) * Math.cos(pub.latitude * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
              const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
              const distance = R * c;
              return distance <= filters.maxDistance;
            } else if (pub.location) {
              // fallback: compare ville
              return pub.location.toLowerCase().includes(filters.city.toLowerCase());
            }
            return false;
          });
        }
      }
      // Pagination côté client
      const startIndex = (page - 1) * ITEMS_PER_PAGE;
      const endIndex = startIndex + ITEMS_PER_PAGE;
      let paginated = pubs.slice(startIndex, endIndex);
      // Tri premium 2 jours
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      paginated.sort((a, b) => {
        const isPremiumA = !!a.isPremium && new Date(a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt) >= twoDaysAgo;
        const isPremiumB = !!b.isPremium && new Date(b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt) >= twoDaysAgo;
        if (isPremiumA && !isPremiumB) return -1;
        if (!isPremiumA && isPremiumB) return 1;
        const dateA = new Date(a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt);
        const dateB = new Date(b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt);
        return dateB - dateA;
      });
      setPublications(paginated);
      setTotalCount(pubs.length);
    } catch (error) {
      console.error('Erreur lors du chargement des publications:', error);
      setPublications([]);
      setTotalCount(0);
    } finally {
      setLoading(false);
    }
  }, [filters, searchText]);

  // Fonction de filtrage et tri côté client (avec le tri intelligent)
  const filterAndSortPublications = (allPubs, searchQuery = "") => {
    if (!allPubs || allPubs.length === 0) return [];

    // Logs de debug réduits
    if (__DEV__) {
      console.log('🔍 Filtrage:', allPubs.length, 'pubs,', filters.type || 'tous types');
    }

    // 1. Filtrage avec debug détaillé
    const filteredPublications = allPubs.filter((publication, index) => {
      if (!publication) {
        return false;
      }
      
      // Type filter
      if (filters.type && publication.type && publication.type !== filters.type) {
        return false;
      }

      // Category filter (skip si "Tous" ou vide)
      if (filters.category && filters.category.trim() && publication.category && publication.category !== filters.category) {
        return false;
      }

      // City filter - seulement si pas de distance maximale définie
      if (filters.city && publication.location && !filters.maxDistance) {
        const cityMatch = publication.location.toLowerCase().includes(filters.city.toLowerCase()) ||
                         filters.city.toLowerCase().includes(publication.location.toLowerCase());
        if (!cityMatch) return false;
      }

      // Distance filter
      if (filters.city && filters.maxDistance) {
        // Recherche plus flexible de la ville utilisateur
        const userCity = senegalCities.find(city => 
          city.name.toLowerCase() === filters.city.toLowerCase() ||
          city.name.toLowerCase().includes(filters.city.toLowerCase()) ||
          filters.city.toLowerCase().includes(city.name.toLowerCase())
        );
        if (userCity) {
          console.log('Ville utilisateur trouvée:', userCity.name, 'Coordonnées:', userCity.latitude, userCity.longitude);
          
          // Si la publication a des coordonnées, calculer la distance
          if (publication.latitude && publication.longitude) {
            const distance = calculateDistance(
              userCity.latitude, userCity.longitude,
              publication.latitude, publication.longitude
            );
            console.log('Distance calculée pour', publication.title, ':', distance, 'km (max:', filters.maxDistance, 'km)');
            if (distance > filters.maxDistance) {
              console.log('Publication exclue car trop loin:', publication.title);
              return false;
            }
          } else {
            console.log('Publication sans coordonnées:', publication.title, 'location:', publication.location);
            // Si pas de coordonnées, essayer de les récupérer depuis la localisation
            const publicationCity = senegalCities.find(city => 
              city.name.toLowerCase() === publication.location?.toLowerCase() ||
              city.name.toLowerCase().includes(publication.location?.toLowerCase()) ||
              publication.location?.toLowerCase().includes(city.name.toLowerCase())
            );
            if (publicationCity) {
              const distance = calculateDistance(
                userCity.latitude, userCity.longitude,
                publicationCity.latitude, publicationCity.longitude
              );
              console.log('Distance calculée via location pour', publication.title, ':', distance, 'km');
              if (distance > filters.maxDistance) return false;
            } else {
              console.log('Ville de publication non trouvée:', publication.location);
              // Si on ne trouve pas la ville, on garde la publication par défaut
            }
          }
        } else {
          console.log('Ville utilisateur non trouvée dans senegalCities:', filters.city);
        }
      }

      // Text search filter
      if (searchQuery.trim()) {
        const searchLower = searchQuery.toLowerCase();
        const titleMatch = publication.title && publication.title.toLowerCase().includes(searchLower);
        const descriptionMatch = publication.description && publication.description.toLowerCase().includes(searchLower);
        const locationMatch = publication.location && publication.location.toLowerCase().includes(searchLower);
        
        if (!titleMatch && !descriptionMatch && !locationMatch) {
          return false;
        }
      }

      // ✅ Publication acceptée
      return true;
    });

    if (__DEV__) {
      console.log('📊 Résultat filtrage:', filteredPublications.length, 'publications');
    }

    // 2. Tri intelligent avec priorité premium (comme précédemment)
    const sortedPublications = filteredPublications.sort((a, b) => {
      const userA = usersMap[a.userId];
      const userB = usersMap[b.userId];
      const isPremiumA = userA?.isPremium || false;
      const isPremiumB = userB?.isPremium || false;
      
      // Dates de publication
      const dateA = new Date(a.createdAt?.seconds * 1000 || Date.now());
      const dateB = new Date(b.createdAt?.seconds * 1000 || Date.now());
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - (2 * 24 * 60 * 60 * 1000));
      
      // Vérifier si les publications premium sont dans les 2 derniers jours
      const isPremiumRecentA = isPremiumA && dateA >= twoDaysAgo;
      const isPremiumRecentB = isPremiumB && dateB >= twoDaysAgo;
      
      // 1. Priorité aux publications premium récentes (moins de 2 jours)
      if (isPremiumRecentA && !isPremiumRecentB) return -1;
      if (!isPremiumRecentA && isPremiumRecentB) return 1;
      
      // 2. Si les deux sont premium récentes ou les deux ne le sont pas, trier par date (plus récent en premier)
      return dateB.getTime() - dateA.getTime();
    });

    return sortedPublications;
  };

  // Charger les publications au montage et quand les filtres changent
  useEffect(() => {
    loadPublications(1);
    setCurrentPage(1);
  }, [filters, loadPublications]);

  // Charger les publications quand la page change
  useEffect(() => {
    if (currentPage > 1) {
      loadPublications(currentPage);
    }
  }, [currentPage, loadPublications]);

  // Gérer le changement de texte de recherche avec debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setCurrentPage(1);
      loadPublications(1, searchText);
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchText, loadPublications]);

  // Les publications sont maintenant déjà filtrées et triées côté serveur
  // Calcul des pages basé sur le count total du serveur
  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPublications(currentPage);
    setRefreshing(false);
  };

  const renderPublication = ({ item }) => {
    // ✅ SÉCURITÉ: Vérification complète des données utilisateur
    const userId = item.userId || item.clientId || "";
    const user = userId ? usersMap[userId] : null;
    const categoryColor = CategoryColors[item.category] || Colors.primary;
    
    // ✅ SÉCURITÉ: Vérifications pour éviter les erreurs TypeError
    const isPremium = !!item.isPremium; // Publication premium = champ isPremium de la publication
    
    // ✅ DEBUG: Log pour tracer les problèmes
    if (!userId) {
      console.warn('⚠️ Publication sans userId:', { id: item.id, title: item.title });
    }
    if (userId && !user) {
      console.warn('⚠️ Utilisateur non trouvé dans usersMap:', { userId, publicationId: item.id });
    }
    
    // Debug pour voir les données disponibles
    const publicationDate = new Date(item.createdAt?.seconds * 1000 || Date.now());
    const now = new Date();
    const twoDaysAgo = new Date(now.getTime() - (2 * 24 * 60 * 60 * 1000));
    const isPremiumRecent = isPremium && publicationDate >= twoDaysAgo;
    
    // Debug premium réduit
    if (__DEV__ && isPremiumRecent) {
      console.log('💎 Publication premium récente:', item.title, 'isPremium:', item.isPremium);
    }

    return (
      <TouchableOpacity
        style={[
          styles.publicationCard,
          isPremium && styles.premiumCard
        ]}
        onPress={() => navigation.navigate("ServiceDetail", { publication: item })}
        activeOpacity={0.7}
      >
        
        {/* Header Section */}
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
              <Text style={styles.categoryText}>{item.category}</Text>
            </View>
            <Text style={styles.publishDate}>
              {new Date(item.createdAt?.seconds * 1000 || Date.now()).toLocaleDateString()}
            </Text>
          </View>
          
          {/* Premium simple avec juste étoile */}
          {isPremium && (
            <View style={styles.simplePremiumBadge}>
              <Ionicons name="star" size={16} color="#FFD700" />
              <Text style={styles.simplePremiumText}>Premium</Text>
            </View>
          )}
        </View>

        {/* Content Section */}
        <View style={styles.cardContent}>
          {/* Nom de l'utilisateur avec fallbacks robustes */}
          <View style={styles.userSection}>
            <View style={styles.userNameContainer}>
              <Text style={styles.userNameText}>
                {(() => {
                  // ✅ PRIORITÉ 1: Données utilisateur depuis usersMap
                  if (user) {
                    const userName = user.nom || user.name || 
                      (user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : null) ||
                      "Utilisateur";
                    return userName;
                  }
                  
                  // ✅ PRIORITÉ 2: Données prestataire dans la publication
                  if (item.prestataire && item.prestataire.trim()) {
                    return item.prestataire;
                  }
                  
                  // ✅ PRIORITÉ 3: Nom depuis clientInfo ou données embarquées
                  if (item.clientInfo?.nom) {
                    return item.clientInfo.nom;
                  }
                  
                  // ✅ FALLBACK: Nom générique basé sur le type
                  return item.type === 'propose' ? 'Prestataire' : 'Client';
                })()}
              </Text>
            </View>
          </View>

          <Text style={styles.publicationTitle}>{item.title}</Text>
          
          <Text style={styles.publicationDescription} numberOfLines={3}>
            {item.description}
          </Text>
        </View>

        {/* Footer Section */}
        <View style={styles.cardFooter}>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={18} color={Colors.primary} />
            <Text style={styles.locationText}>{item.location}</Text>
          </View>
          
          {item.price && (
            <View style={styles.priceContainer}>
              <Text style={styles.priceText}>
                {item.price.toLocaleString()} FCFA
              </Text>
              {item.negotiable && (
                <Text style={styles.negotiableText}>Négociable</Text>
              )}
            </View>
          )}
        </View>

      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle}>Résultats</Text>
          
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Affinez la recherche..."
            value={searchText}
            onChangeText={(text) => {
              setSearchText(text);
              setCurrentPage(1); // Reset to first page when searching
              // La recherche sera déclenchée par le useEffect avec debounce
            }}
            placeholderTextColor={Colors.textSecondary}
            autoComplete="off"
            autoCorrect={false}
            importantForAutofill="no"
            textContentType="none"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => {
              setSearchText("");
              setCurrentPage(1);
              // Rechargement automatique par le useEffect
            }}>
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>



      {/* Results */}
      <View style={styles.resultsContainer}>
        <FlatList
          data={publications}
          keyExtractor={(item) => item.id}
          renderItem={renderPublication}
          removeClippedSubviews={true}
          maxToRenderPerBatch={10}
          windowSize={5}
          initialNumToRender={10}
          updateCellsBatchingPeriod={50}
          showsVerticalScrollIndicator={false}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListHeaderComponent={() => (
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsCount}>
                {totalCount} résultat{totalCount > 1 ? 's' : ''} trouvé{totalCount > 1 ? 's' : ''}
              </Text>
              {totalPages > 1 && (
                <Text style={styles.pageInfo}>
                  Page {currentPage} sur {totalPages}
                </Text>
              )}
            </View>
          )}
          ListEmptyComponent={() => (
            loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.loadingText}>Chargement des résultats...</Text>
              </View>
            ) : (
              <View style={styles.emptyContainer}>
                <Ionicons name="search-outline" size={64} color={Colors.textSecondary} />
                <Text style={styles.emptyTitle}>Aucun résultat</Text>
                <Text style={styles.emptyText}>
                  Aucune publication ne correspond à vos critères de recherche
                </Text>
                <TouchableOpacity 
                  style={styles.clearButton} 
                  onPress={() => navigation.goBack()}
                >
                  <Text style={styles.clearButtonText}>Modifier les filtres</Text>
                </TouchableOpacity>
              </View>
            )
          )}
          ListFooterComponent={() => (
            // Pagination dans le contenu scrollable
            totalPages > 1 ? (
              <View style={styles.scrollablePaginationContainer}>
                <TouchableOpacity
                  style={[
                    styles.paginationButton,
                    currentPage === 1 && styles.paginationButtonDisabled
                  ]}
                  onPress={() => {
                    const newPage = currentPage - 1;
                    setCurrentPage(newPage);
                    loadPublications(newPage);
                  }}
                  disabled={currentPage === 1 || loading}
                >
                  <Ionicons 
                    name="chevron-back" 
                    size={20} 
                    color={currentPage === 1 ? Colors.textSecondary : Colors.primary} 
                  />
                  <Text style={[
                    styles.paginationButtonText,
                    currentPage === 1 && styles.paginationButtonTextDisabled
                  ]}>
                    Précédent
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.paginationButton,
                    currentPage === totalPages && styles.paginationButtonDisabled
                  ]}
                  onPress={() => {
                    const newPage = currentPage + 1;
                    setCurrentPage(newPage);
                    loadPublications(newPage);
                  }}
                  disabled={currentPage === totalPages || loading}
                >
                  <Text style={[
                    styles.paginationButtonText,
                    currentPage === totalPages && styles.paginationButtonTextDisabled
                  ]}>
                    Suivant
                  </Text>
                  <Ionicons 
                    name="chevron-forward" 
                    size={20} 
                    color={currentPage === totalPages ? Colors.textSecondary : Colors.primary} 
                  />
                </TouchableOpacity>
              </View>
            ) : null
          )}
        />
      </View>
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
    paddingHorizontal: Math.max(16, width * 0.04),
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
  headerIconContainer: {
    width: Math.max(50, Math.min(70, width * 0.15)),
    height: Math.max(35, Math.min(45, width * 0.1)),
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIcon: {
    width: '90%',
    height: '90%',
    maxWidth: 50,
    maxHeight: 50,
  },
  filterButton: {
    padding: 8,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    ...Typography.body1,
    color: Colors.text,
  },
  resultsContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  resultsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 16,
  },
  resultsCount: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  pageInfo: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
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
    borderWidth: 2,
    shadowColor: "#FFD700",
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
    // Même fond blanc que les publications normales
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
  publicationTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: 12,
    lineHeight: 24,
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
    fontSize: 14,
  },
  negotiableText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: "500",
    fontSize: 10,
    marginTop: 2,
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

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  loadingText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginTop: 16,
    textAlign: "center",
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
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
    textAlign: "center",
    marginBottom: 24,
    paddingHorizontal: 32,
  },
  clearButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  clearButtonText: {
    ...Typography.button,
    color: "#ffffff",
  },
  // Pagination styles
  scrollablePaginationContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 20,
    paddingHorizontal: 24,
    marginTop: 20,
    marginBottom: 20,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.border,
    marginHorizontal: 0,
  },
  paginationButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  paginationButtonDisabled: {
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  paginationButtonText: {
    ...Typography.button,
    color: Colors.primary,
    marginHorizontal: 4,
  },
  paginationButtonTextDisabled: {
    color: Colors.textSecondary,
  },
});