import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Modal, TouchableOpacity, ScrollView, Platform, StatusBar } from 'react-native';
import { Button } from 'react-native-paper';
import MapView, { Marker } from 'react-native-maps';
import { useApp } from '../contexts/AppContextVille';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Theme';
import { collection, query, orderBy, limit, getDocs, where, startAfter } from 'firebase/firestore';
import senegalCities from '../utils/senegalCities';
import { db, COLLECTIONS } from '../firebase';
import AppIcon from '../components/AppIcon';

import { useNavigation } from '@react-navigation/native';

// ✅ FONCTION UTILITAIRE POUR SÉCURISER LES PUBLICATIONS (identique à AppContext)
const createSafePublication = (doc) => {
  try {
    const data = doc.data();
    
    // ✅ EXTRACTION ROBUSTE DE L'USER ID
    const userId = data.userId || data.clientId || data.authorId || data.user_id || "";
    
    // ✅ DEBUG: Log si userId manquant
    if (!userId) {
      console.warn('⚠️ MAP createSafePublication: userId manquant pour doc', doc.id, 'data keys:', Object.keys(data));
    }
    
    // Statut premium simplifié
    let isPremium = data.isPremium || (data.clientInfo && data.clientInfo.isPremium) || false;
    
    // Nom auteur simplifié
    let auteurNom = data.prestataire || (data.clientInfo ? data.clientInfo.nom : "") || "";
    
    return {
      id: doc.id,
      userId: userId,
      title: data.title || "Service sans titre",
      category: data.category || "Autre",
      location: data.location || data.zone || data.ville || "",
      price: data.price || data.budget || "À négocier",
      tarif: data.tarif || data.budget || data.price || "",
      description: data.description || "",
      createdAt: data.createdAt || data.dateCreation || new Date(),
      // ✅ LOGIQUE DE TYPE IDENTIQUE À L'APPCONTEXT
      type: data.type || (data.clientId ? "propose" : "cherche"),
      isPremium,
      prestataire: auteurNom,
      ville: data.ville || "",
      zone: data.zone || "",
      quartier: data.quartier || "",
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
    };
  } catch (error) {
    console.error("❌ Erreur createSafePublication:", error, "doc:", doc.id);
    
    // ✅ SÉCURITÉ: Essayer de récupérer userId même en cas d'erreur
    let fallbackUserId = "";
    try {
      const data = doc.data();
      fallbackUserId = data?.userId || data?.clientId || data?.authorId || "";
    } catch (e) {
      // Si même l'accès aux data échoue, laisser vide mais logger
      console.error("❌ Impossible d'accéder aux données du document:", doc.id);
    }
    
    return {
      id: doc.id || "error",
      userId: fallbackUserId, // ✅ Utiliser le fallback au lieu de ""
      title: "Erreur de chargement",
      category: "",
      location: "",
      price: "À négocier",
      tarif: "",
      description: "",
      createdAt: new Date(),
      type: "cherche",
      isPremium: false,
      prestataire: "",
      ville: "",
      zone: "",
      quartier: "",
      latitude: null,
      longitude: null,
    };
  }
};

export default function CartePremiumScreen() {
  const { user, userType, usersMap, refreshPublications } = useApp(); // ✅ Ne plus utiliser toutes les publications du contexte
  const [mapPublications, setMapPublications] = useState([]); // ✅ Publications spécifiques à la carte
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedLocationPubs, setSelectedLocationPubs] = useState([]); // Publications paginées pour une localisation
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1); // ✅ Page actuelle pour la pagination
  const [hasMorePages, setHasMorePages] = useState(false); // ✅ Y a-t-il plus de pages ?
  const [totalPubs, setTotalPubs] = useState(0); // ✅ Nombre total de publications pour cette localisation
  const [lastDoc, setLastDoc] = useState(null); // ✅ Dernier document pour pagination Firebase
  const [mapRegion, setMapRegion] = useState(null); // ✅ Région visible de la carte
  const [filterType, setFilterType] = useState(null); // 'propose' ou 'cherche'
  const [selectedCategory, setSelectedCategory] = useState(null); // Catégorie sélectionnée
  const [showFilters, setShowFilters] = useState(true); // Afficher l'écran de filtres
  const [showCategories, setShowCategories] = useState(false); // Afficher l'écran de sélection des catégories
  const [showEmptyState, setShowEmptyState] = useState(false); // Afficher l'état vide
  const navigation = useNavigation();

  // Catégories disponibles (identiques à RechercheScreen)
  const categories = [
    "Tous",
    "Ménage",
    "Cuisine", 
    "Garde d'enfants",
    "Petits travaux",
    "Transport",
    "Autres"
  ];

  // 🎯 CONSTANTES D'OPTIMISATION
  const ITEMS_PER_PAGE = 10; // ✅ 10 publications par page exactement
  const MAX_MAP_PUBLICATIONS = 100; // ✅ Limite pour affichage initial des markers
  const LOCATION_PAGINATION_LIMIT = 10; // ✅ Charger 10 par 10 pour une localisation

  // ✅ CHARGEMENT PAGINÉ FIRESTORE POUR LA CARTE AVEC FILTRES ET TRI PREMIUM
  // Correction : filtrer type/category côté Firestore, localisation/distance côté client
  const loadMapPublications = useCallback(async (type = null, category = null, region = null, page = 1, city = null, maxDistance = null) => {
    if (!user?.isPremium) return;
    setLoading(true);
    setInitialLoading(true);
    try {
      let constraints = [];
      if (type) constraints.push(where('type', '==', type));
      if (category && category !== 'Tous') constraints.push(where('category', '==', category));
      constraints.push(orderBy('createdAt', 'desc'));
      constraints.push(limit(MAX_MAP_PUBLICATIONS));
      const q = query(collection(db, COLLECTIONS.PUBLICATIONS), ...constraints);
      const snapshot = await getDocs(q);
      let pubs = snapshot.docs.map(doc => createSafePublication(doc));
      // Filtrer localisation/distance côté client si city et maxDistance sont fournis
      if (city && maxDistance) {
        const userCity = senegalCities.find(c =>
          c.name.toLowerCase() === city.toLowerCase() ||
          c.name.toLowerCase().includes(city.toLowerCase()) ||
          city.toLowerCase().includes(c.name.toLowerCase())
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
              return distance <= maxDistance;
            } else if (pub.location) {
              return pub.location.toLowerCase().includes(city.toLowerCase());
            }
            return false;
          });
        }
      }
      // Filtrer les coordonnées valides
      pubs = pubs.filter(item => item.latitude && item.longitude && item.latitude >= -90 && item.latitude <= 90 && item.longitude >= -180 && item.longitude <= 180);
      // Tri premium 2 jours
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      pubs.sort((a, b) => {
        const isPremiumA = !!a.isPremium && new Date(a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt) >= twoDaysAgo;
        const isPremiumB = !!b.isPremium && new Date(b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt) >= twoDaysAgo;
        if (isPremiumA && !isPremiumB) return -1;
        if (!isPremiumA && isPremiumB) return 1;
        const dateA = new Date(a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt);
        const dateB = new Date(b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt);
        return dateB - dateA;
      });
      setMapPublications(pubs);
      setShowEmptyState(pubs.length === 0 && type && category);
    } catch (error) {
      console.error('❌ Erreur chargement publications carte:', error);
      setMapPublications([]);
      setShowEmptyState(true);
    } finally {
      setLoading(false);
      setInitialLoading(false);
    }
  }, [user?.isPremium]);

  // ✅ CHARGEMENT PAGINÉ DES PUBLICATIONS POUR UNE LOCALISATION - VRAIE PAGINATION
  const loadLocationPublications = useCallback(async (latitude, longitude, page = 1, append = false) => {
    setLocationLoading(true);
    try {
      console.log(`🔍 Chargement page ${page} pour localisation ${latitude}, ${longitude}`);
      
      // Calculer les bornes approximatives pour la localisation (rayon d'environ 5km)
      const latDelta = 0.045; // ~5km
      const lonDelta = 0.045; // ~5km
      
      // ✅ PREMIÈRE PAGE - Charger pour calculer le total ET récupérer la première page
      if (page === 1) {
        // Charger plus de publications pour calculer le total filtré par localisation
        const totalQuery = query(
          collection(db, COLLECTIONS.PUBLICATIONS),
          orderBy('createdAt', 'desc'),
          limit(500) // Limite raisonnable pour calculer le total
        );

        const totalSnapshot = await getDocs(totalQuery);
        const allPublicationsInArea = totalSnapshot.docs
          .map(doc => ({ doc, publication: createSafePublication(doc) }))
          .filter(({ publication: item }) => {
            if (!item.latitude || !item.longitude) return false;
            
            // Filtrer par proximité géographique
            const latDiff = Math.abs(item.latitude - latitude);
            const lonDiff = Math.abs(item.longitude - longitude);
            const isInRange = latDiff <= latDelta && lonDiff <= lonDelta;
            
            // Filtre par type
            const matchesType = filterType ? item.type === filterType : true;
            
            // Filtre par catégorie
            const matchesCategory = !selectedCategory || selectedCategory === "Tous" || item.category === selectedCategory;
            
            return isInRange && matchesType && matchesCategory;
          });

        console.log(`📊 Total publications dans cette zone: ${allPublicationsInArea.length}`);
        
        // Prendre les 10 premières pour la première page
        const firstPage = allPublicationsInArea.slice(0, LOCATION_PAGINATION_LIMIT);
        
        setSelectedLocationPubs(firstPage.map(({ publication }) => publication));
        setTotalPubs(allPublicationsInArea.length);
        setHasMorePages(allPublicationsInArea.length > LOCATION_PAGINATION_LIMIT);
        setCurrentPage(1);
        
        // Stocker le dernier document pour la pagination suivante
        if (firstPage.length > 0) {
          setLastDoc(firstPage[firstPage.length - 1].doc);
        }
      } else {
        // ✅ PAGES SUIVANTES - Utiliser startAfter pour une vraie pagination
        if (!lastDoc) {
          console.error('❌ Pas de dernier document pour la pagination');
          return;
        }

        const nextQuery = query(
          collection(db, COLLECTIONS.PUBLICATIONS),
          orderBy('createdAt', 'desc'),
          startAfter(lastDoc),
          limit(LOCATION_PAGINATION_LIMIT * 3) // Charger plus pour filtrer par localisation
        );

        const nextSnapshot = await getDocs(nextQuery);
        const nextPublications = nextSnapshot.docs
          .map(doc => ({ doc, publication: createSafePublication(doc) }))
          .filter(({ publication: item }) => {
            if (!item.latitude || !item.longitude) return false;
            
            // Filtrer par proximité géographique
            const latDiff = Math.abs(item.latitude - latitude);
            const lonDiff = Math.abs(item.longitude - longitude);
            const isInRange = latDiff <= latDelta && lonDiff <= lonDelta;
            
            // Filtre par type
            const matchesType = filterType ? item.type === filterType : true;
            
            // Filtre par catégorie
            const matchesCategory = !selectedCategory || selectedCategory === "Tous" || item.category === selectedCategory;
            
            return isInRange && matchesType && matchesCategory;
          });

        // Prendre les 10 suivantes
        const nextPage = nextPublications.slice(0, LOCATION_PAGINATION_LIMIT);
        
        console.log(`📄 Page ${page}: ${nextPage.length} nouvelles publications`);
        
        if (append) {
          setSelectedLocationPubs(prev => [...prev, ...nextPage.map(({ publication }) => publication)]);
        } else {
          setSelectedLocationPubs(nextPage.map(({ publication }) => publication));
        }
        
        setCurrentPage(page);
        setHasMorePages(nextPage.length === LOCATION_PAGINATION_LIMIT && nextPublications.length > LOCATION_PAGINATION_LIMIT);
        
        // Mettre à jour le dernier document
        if (nextPage.length > 0) {
          setLastDoc(nextPage[nextPage.length - 1].doc);
        }
      }

    } catch (error) {
      console.error('❌ Erreur chargement publications localisation:', error);
      setSelectedLocationPubs([]);
      setHasMorePages(false);
    } finally {
      setLocationLoading(false);
    }
  }, [filterType, selectedCategory, lastDoc]);

  // ✅ CHARGEMENT INITIAL (seulement quand un filtre et une catégorie sont sélectionnés)
  useEffect(() => {
    if (filterType && selectedCategory && !showFilters && !showCategories) {
      console.log(`🔄 Chargement avec filterType: ${filterType}, selectedCategory: ${selectedCategory}`);
      loadMapPublications(filterType, selectedCategory);
    }
  }, [loadMapPublications, filterType, selectedCategory, showFilters, showCategories]);

  // Fonction pour déterminer si un utilisateur est premium
  // Correction : le design premium doit dépendre uniquement du champ de la publication
  const getIsPremium = (item) => {
    return !!item.isPremium;
  };

  // ✅ Utiliser les publications optimisées pour la carte
  const allItems = mapPublications;

  // Grouper par ville/coordonnées arrondies (pour grossir le point si plusieurs)
  const groupByLocation = {};
  allItems.forEach(item => {
    // Arrondir à 3 décimales pour regrouper par ville
    const lat = Math.round(item.latitude * 1000) / 1000;
    const lng = Math.round(item.longitude * 1000) / 1000;
    const key = `${lat},${lng}`;
    if (!groupByLocation[key]) {
      groupByLocation[key] = { items: [], latitude: lat, longitude: lng };
    }
    groupByLocation[key].items.push(item);
  });
  const groupedMarkers = Object.values(groupByLocation);

  // Fonction de tri : premium prioritaire pendant 2 jours, puis plus récent
  const sortServices = (arr) => {
    return arr.slice().sort((a, b) => {
      // Fonction utilitaire pour obtenir la date de publication
      const getDateValue = (val) => {
        if (!val) return 0;
        if (typeof val === "object") {
          if (val.seconds) return val.seconds * 1000;
          if (typeof val.toDate === "function") return val.toDate().getTime();
        }
        const d = new Date(val);
        return isNaN(d.getTime()) ? 0 : d.getTime();
      };

      // Boost premium de 2 jours (48 heures)
      const PREMIUM_BOOST_MS = 2 * 24 * 60 * 60 * 1000; // 2 jours en millisecondes
      
      const aDate = getDateValue(a.createdAt || a.dateCreation);
      const bDate = getDateValue(b.createdAt || b.dateCreation);
      
      // Score composite = date de publication + bonus premium (si applicable)
      const aScore = aDate + (getIsPremium(a) ? PREMIUM_BOOST_MS : 0);
      const bScore = bDate + (getIsPremium(b) ? PREMIUM_BOOST_MS : 0);
      
      return bScore - aScore; // Tri décroissant (plus récent/premium en premier)
    });
  };

  // Région par défaut : Dakar
  const initialRegion = {
    latitude: 14.6928,
    longitude: -17.4467,
    latitudeDelta: 3.5,
    longitudeDelta: 3.5,
  };
  // ✅ GESTION DU RAFRAÎCHISSEMENT INTELLIGENT
  const handleRegionChange = useCallback((region) => {
    setMapRegion(region);
    // On pourrait implémenter un rafraîchissement basé sur la distance parcourue
    // Pour l'instant, on garde simple avec le chargement initial
  }, []);

  // Si l'utilisateur n'est pas premium, afficher un écran de verrouillage
  if (!user?.isPremium) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <Ionicons name="lock-closed" size={64} color={Colors.primary} style={{ marginBottom: 24 }} />
        <Text style={{ fontSize: 22, fontWeight: 'bold', color: Colors.primary, marginBottom: 12 }}>Carte Premium</Text>
        <Text style={{ fontSize: 16, color: '#888', textAlign: 'center', marginBottom: 24 }}>
          Cette fonctionnalité est réservée aux membres Premium.
        </Text>
        <Button
          mode="contained"
          onPress={() => navigation.navigate('Profil')}
          style={{ borderRadius: 12, paddingHorizontal: 32 }}
        >
          Passer Premium
        </Button>
      </View>
    );
  }

  // ✅ ÉCRAN DE SÉLECTION DES CATÉGORIES
  if (showCategories) {
    return (
      <View style={styles.filterContainer}>
        <View style={styles.filterHeader}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => {
              setShowCategories(false);
              setShowFilters(true);
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <Text style={styles.filterTitle}>Choisir une catégorie</Text>
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>

        <ScrollView style={styles.filterContent} contentContainerStyle={styles.filterScrollContent}>
          <View style={styles.filterCard}>
            <View style={styles.filterIconContainer}>
              <Ionicons name="apps" size={48} color={Colors.primary} />
            </View>
            
            <Text style={styles.filterMainTitle}>
              {filterType === 'propose' ? 'Catégories d\'offres' : 'Catégories de demandes'}
            </Text>
            <Text style={styles.filterSubtitle}>
              Sélectionnez une catégorie pour affiner votre recherche sur la carte
            </Text>

            <View style={styles.categoriesGrid}>
              {categories.map((category, index) => {
                const isSelected = selectedCategory === category;
                const categoryIcons = {
                  "Tous": "grid",
                  "Ménage": "home",
                  "Cuisine": "restaurant",
                  "Garde d'enfants": "people",
                  "Petits travaux": "hammer",
                  "Transport": "car",
                  "Autres": "ellipsis-horizontal"
                };

                return (
                  <TouchableOpacity
                    key={index}
                    style={[styles.categoryOption, isSelected && styles.categoryOptionSelected]}
                    onPress={() => {
                      console.log(`📱 Catégorie sélectionnée: ${category}, Type: ${filterType}`);
                      setSelectedCategory(category);
                      setShowCategories(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.categoryIconContainer, isSelected && styles.categoryIconContainerSelected]}>
                      <Ionicons 
                        name={categoryIcons[category]} 
                        size={28} 
                        color={isSelected ? Colors.white : Colors.primary} 
                      />
                    </View>
                    <Text style={[styles.categoryText, isSelected && styles.categoryTextSelected]}>
                      {category}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ✅ ÉCRAN DE SÉLECTION DES FILTRES
  if (showFilters) {
    return (
      <View style={styles.filterContainer}>
        <View style={styles.filterHeader}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <Text style={styles.filterTitle}>Carte Premium</Text>
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>

        <ScrollView style={styles.filterContent} contentContainerStyle={styles.filterScrollContent}>
          <View style={styles.filterCard}>
            <View style={styles.filterIconContainer}>
              <Ionicons name="map" size={48} color={Colors.primary} />
            </View>
            
            <Text style={styles.filterMainTitle}>Choisissez votre type de recherche</Text>
            <Text style={styles.filterSubtitle}>Sélectionnez le type de publications que vous souhaitez voir sur la carte</Text>

            <View style={styles.filterOptions}>
              {/* Option: Voir les offres de travail */}
              <TouchableOpacity
                style={[styles.filterOption, filterType === 'propose' && styles.filterOptionSelected]}
                onPress={() => {
                  setFilterType('propose');
                  setShowFilters(false);
                  setShowCategories(true);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.filterOptionIcon}>
                  <Ionicons name="briefcase" size={32} color={filterType === 'propose' ? Colors.white : Colors.primary} />
                </View>
                <View style={styles.filterOptionContent}>
                  <Text style={[styles.filterOptionTitle, filterType === 'propose' && styles.filterOptionTitleSelected]}>
                    Voir les offres
                  </Text>
                  <Text style={[styles.filterOptionDesc, filterType === 'propose' && styles.filterOptionDescSelected]}>
                    Trouver du travail • Services proposés par des prestataires
                  </Text>
                </View>
                <Ionicons 
                  name="chevron-forward" 
                  size={24} 
                  color={filterType === 'propose' ? Colors.white : Colors.textMuted} 
                />
              </TouchableOpacity>

              {/* Option: Voir les demandes */}
              <TouchableOpacity
                style={[styles.filterOption, filterType === 'cherche' && styles.filterOptionSelected]}
                onPress={() => {
                  setFilterType('cherche');
                  setShowFilters(false);
                  setShowCategories(true);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.filterOptionIcon}>
                  <Ionicons name="search" size={32} color={filterType === 'cherche' ? Colors.white : Colors.primary} />
                </View>
                <View style={styles.filterOptionContent}>
                  <Text style={[styles.filterOptionTitle, filterType === 'cherche' && styles.filterOptionTitleSelected]}>
                    Voir les demandes
                  </Text>
                  <Text style={[styles.filterOptionDesc, filterType === 'cherche' && styles.filterOptionDescSelected]}>
                    Trouver des clients • Services recherchés par des particuliers
                  </Text>
                </View>
                <Ionicons 
                  name="chevron-forward" 
                  size={24} 
                  color={filterType === 'cherche' ? Colors.white : Colors.textMuted} 
                />
              </TouchableOpacity>
            </View>


          </View>
        </ScrollView>
      </View>
    );
  }

  // ✅ ÉCRAN DE CHARGEMENT INITIAL
  if (initialLoading && filterType && selectedCategory && !showFilters && !showCategories) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Chargement de la carte...</Text>
        <Text style={styles.loadingSubtext}>
          Recherche des {filterType === 'propose' ? 'offres' : 'demandes'} • {selectedCategory}
        </Text>
      </View>
    );
  }

  // ✅ ÉCRAN D'ÉTAT VIDE
  if (showEmptyState && filterType && selectedCategory && !showFilters && !showCategories && !loading) {
    return (
      <View style={styles.emptyStateContainer}>
        <View style={styles.emptyStateContent}>
          <View style={styles.emptyStateIconContainer}>
            <Ionicons name="search-outline" size={64} color={Colors.textMuted} />
          </View>
          
          <Text style={styles.emptyStateTitle}>Aucune publication trouvée</Text>
          <Text style={styles.emptyStateSubtitle}>
            Aucune {filterType === 'propose' ? 'offre' : 'demande'} dans la catégorie "{selectedCategory}" n'est disponible pour le moment.
          </Text>
          
          <View style={styles.emptyStateActions}>
            <TouchableOpacity
              style={styles.emptyStateButton}
              onPress={() => {
                setSelectedCategory("Tous");
                loadMapPublications(filterType, "Tous");
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="grid" size={20} color={Colors.white} />
              <Text style={styles.emptyStateButtonText}>Voir toutes les catégories</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.emptyStateButtonSecondary}
              onPress={() => {
                setShowCategories(true);
                setShowEmptyState(false);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="refresh" size={20} color={Colors.primary} />
              <Text style={styles.emptyStateButtonSecondaryText}>Changer de catégorie</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
        {/* ✅ Header de la carte avec informations et boutons */}
        <View style={styles.mapTopBar}>
          <TouchableOpacity 
            style={styles.mapBackButton}
            onPress={() => {
              setShowFilters(true);
              setShowCategories(false);
              setSelectedCategory(null);
              setShowEmptyState(false);
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="options" size={20} color={Colors.primary} />
          </TouchableOpacity>
          
          <View style={styles.mapTopInfo}>
            <Text style={styles.mapTopText}>
              {filterType === 'propose' ? '💼 Offres de service' : '🔍 Demandes de service'}
              {selectedCategory && selectedCategory !== "Tous" && ` • ${selectedCategory}`}
            </Text>
            <Text style={styles.mapTopSubtext}>
              {allItems.length} publication{allItems.length > 1 ? 's' : ''} trouvée{allItems.length > 1 ? 's' : ''}
            </Text>
          </View>

          <TouchableOpacity 
            style={styles.mapRefreshButton}
            onPress={() => loadMapPublications(filterType, selectedCategory)}
            disabled={loading}
            activeOpacity={0.7}
          >
            <Ionicons 
              name="refresh" 
              size={20} 
              color={loading ? Colors.textMuted : Colors.primary} 
            />
          </TouchableOpacity>
        </View>

        <MapView
          style={{ flex: 1 }}
          initialRegion={initialRegion}
          showsUserLocation={true}
          showsMyLocationButton={true}
          onRegionChangeComplete={handleRegionChange}
          // ✅ Optimisations de performance
          maxZoomLevel={18}
          minZoomLevel={8}
          loadingEnabled={true}
          loadingIndicatorColor={Colors.primary}
        >
          {groupedMarkers.map((group, idx) => {
            const count = group.items.length;
            // ✅ Taille progressive basée sur le nombre : min 20, max 50
            const markerSize = Math.min(50, 20 + count * 4);
            const firstItem = group.items[0];
            
            return (
              <Marker
                key={group.latitude + ',' + group.longitude}
                coordinate={{ latitude: group.latitude, longitude: group.longitude }}
                onPress={async () => {
                  // ✅ RESET DE LA PAGINATION
                  setCurrentPage(1);
                  setSelectedLocationPubs([]);
                  setHasMorePages(false);
                  setTotalPubs(0);
                  setLastDoc(null);
                  
                  if (count === 1) {
                    setSelectedItem(firstItem);
                  } else {
                    // ✅ CHARGER SEULEMENT LA PREMIÈRE PAGE (10 publications)
                    setSelectedItem(group.items); // Pour afficher le loading
                    await loadLocationPublications(group.latitude, group.longitude, 1, false);
                  }
                }}
              >
                <View style={{ alignItems: 'center' }}>
                  <View style={{
                    width: markerSize,
                    height: markerSize,
                    borderRadius: markerSize / 2,
                    // ✅ Couleur basée sur le type de filtre
                    backgroundColor: filterType === 'propose' ? '#4ECDC4' : '#FF6B6B',
                    justifyContent: 'center',
                    alignItems: 'center',
                    borderWidth: 3,
                    borderColor: '#fff',
                    shadowColor: '#000',
                    shadowOpacity: 0.3,
                    shadowRadius: 6,
                    elevation: 8,
                  }}>
                    {/* ✅ PAS DE CHIFFRE - Juste un point coloré */}
                  </View>
                </View>
              </Marker>
            );
          })}
        </MapView>
        {/* Modal fiche service/offre (supporte 1 ou plusieurs) */}
        <Modal
          visible={!!selectedItem}
          transparent
          animationType="slide"
          onRequestClose={() => {
            setSelectedItem(null);
            setSelectedLocationPubs([]);
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { maxHeight: '85%' }]}> 
              {Array.isArray(selectedItem) ? (
                <>
                  <Text style={[styles.title, { textDecorationLine: 'underline', marginBottom: 20 }]}>
                    Publications à {selectedItem[0]?.location || selectedItem[0]?.ville || 'cet endroit'}
                  </Text>
                  
                  {/* Information sur le chargement et pagination */}
                  <View style={{ backgroundColor: Colors.secondaryLight, borderRadius: 8, padding: 12, marginBottom: 16 }}>
                    {locationLoading ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                        <ActivityIndicator size="small" color={Colors.primary} />
                        <Text style={{ fontSize: 14, color: Colors.primary, marginLeft: 8 }}>
                          Chargement page {currentPage}...
                        </Text>
                      </View>
                    ) : (
                      <>
                        <Text style={{ fontSize: 14, color: Colors.textMuted, textAlign: 'center' }}>
                          � Page {currentPage} : {selectedLocationPubs.length} publications affichées
                        </Text>
                        <Text style={{ fontSize: 12, color: Colors.textMuted, textAlign: 'center', marginTop: 4 }}>
                          {totalPubs} publication{totalPubs > 1 ? 's' : ''} au total dans cette zone • {LOCATION_PAGINATION_LIMIT} par page
                        </Text>
                      </>
                    )}
                  </View>
                  
                  <ScrollView style={{ width: '100%' }} contentContainerStyle={{ paddingBottom: 16 }}>
                    {/* ✅ AFFICHER SEULEMENT LES PUBLICATIONS DE LA PAGE ACTUELLE */}
                    {sortServices(selectedLocationPubs)
                      .map((item, i) => (
                        <TouchableOpacity
                          key={item.id || i}
                          style={{ marginBottom: 12, borderBottomWidth: i !== selectedLocationPubs.length - 1 ? 1 : 0, borderBottomColor: '#eee', paddingBottom: 8 }}
                          onPress={() => {
                            // ✅ DEBUG: Log des données avant navigation
                            console.log('🗺️ MAP NAVIGATION - Item data:', {
                              id: item.id,
                              title: item.title,
                              userId: item.userId,
                              clientId: item.clientId,
                              hasUserId: !!(item.userId || item.clientId)
                            });
                            
                            setSelectedItem(null);
                            setSelectedLocationPubs([]);
                            navigation.navigate('ServiceDetail', { publication: item });
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.title}>{item.title}</Text>
                          <Text style={styles.category}>{item.category}</Text>
                          {/* Nom de l'utilisateur */}
                          {item.prestataire && (
                            <Text style={{ color: Colors.textMuted, fontSize: 13, textAlign: 'center' }}>par {item.prestataire}</Text>
                          )}
                          {/* Date de publication */}
                          {item.createdAt && (
                            <Text style={{ color: Colors.textMuted, fontSize: 12, textAlign: 'center' }}>{
                              (() => {
                                let dateObj = null;
                                if (typeof item.createdAt === 'string' || typeof item.createdAt === 'number') {
                                  dateObj = new Date(item.createdAt);
                                } else if (item.createdAt && typeof item.createdAt.toDate === 'function') {
                                  dateObj = item.createdAt.toDate();
                                }
                                return dateObj && !isNaN(dateObj)
                                  ? dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
                                  : '';
                              })()
                            }</Text>
                          )}
                          {item.tarif && (
                            <Text style={styles.price}>{item.tarif}</Text>
                          )}
                          {item.budget && (
                            <Text style={styles.price}>{item.budget}</Text>
                          )}
                          {item.description && (
                            <Text style={styles.desc}>{item.description}</Text>
                          )}
                          {getIsPremium(item) && (
                            <View style={{
                              backgroundColor: "#FFD700",
                              borderRadius: 6,
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                              marginTop: 8,
                              alignSelf: "center",
                            }}>
                              <Text style={{
                                color: "#8B7500",
                                fontWeight: "bold",
                                fontSize: 12,
                                textAlign: 'center'
                              }}>
                                PREMIUM ⭐
                              </Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      ))}
                  </ScrollView>
                  
                  {/* ✅ CONTRÔLES DE PAGINATION */}
                  {totalPubs > LOCATION_PAGINATION_LIMIT && (
                    <View style={styles.paginationControls}>
                      {/* Bouton Page Précédente */}
                      <TouchableOpacity 
                        style={[styles.paginationButton, currentPage === 1 && styles.paginationButtonDisabled]}
                        onPress={async () => {
                          if (currentPage > 1) {
                            // Pour revenir en arrière, on doit recharger depuis le début
                            // Ce n'est pas optimal mais Firebase ne permet pas de paginer en arrière facilement
                            setLastDoc(null);
                            await loadLocationPublications(selectedItem[0]?.latitude, selectedItem[0]?.longitude, 1, false);
                          }
                        }}
                        disabled={currentPage === 1 || locationLoading}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="chevron-back" size={16} color={currentPage === 1 ? Colors.textMuted : Colors.white} />
                        <Text style={[styles.paginationButtonText, currentPage === 1 && styles.paginationButtonTextDisabled]}>
                          Première page
                        </Text>
                      </TouchableOpacity>

                      {/* Indicateur de page */}
                      <View style={styles.pageIndicator}>
                        <Text style={styles.pageIndicatorText}>
                          Page {currentPage}
                        </Text>
                        <Text style={{ fontSize: 11, color: Colors.textMuted }}>
                          {selectedLocationPubs.length} / {totalPubs} total
                        </Text>
                      </View>

                      {/* Bouton Page Suivante */}
                      <TouchableOpacity 
                        style={[styles.paginationButton, !hasMorePages && styles.paginationButtonDisabled]}
                        onPress={async () => {
                          if (hasMorePages) {
                            await loadLocationPublications(selectedItem[0]?.latitude, selectedItem[0]?.longitude, currentPage + 1, false);
                          }
                        }}
                        disabled={!hasMorePages || locationLoading}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.paginationButtonText, !hasMorePages && styles.paginationButtonTextDisabled]}>
                          Page suivante
                        </Text>
                        <Ionicons name="chevron-forward" size={16} color={!hasMorePages ? Colors.textMuted : Colors.white} />
                      </TouchableOpacity>
                    </View>
                  )}
                  
                  <TouchableOpacity 
                    style={styles.closeBtn} 
                    onPress={() => {
                      setSelectedItem(null);
                      setSelectedLocationPubs([]);
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>Fermer</Text>
                  </TouchableOpacity>
                </>
              ) : selectedItem && (
                <>
                  <Text style={[styles.title, { textDecorationLine: 'underline', marginBottom: 20 }]}>Publications à {selectedItem.location || selectedItem.ville || 'cet endroit'} :</Text>
                  <TouchableOpacity
                    onPress={() => {
                      // ✅ DEBUG: Log des données avant navigation
                      console.log('🗺️ MAP NAVIGATION SINGLE - Item data:', {
                        id: selectedItem.id,
                        title: selectedItem.title,
                        userId: selectedItem.userId,
                        clientId: selectedItem.clientId,
                        hasUserId: !!(selectedItem.userId || selectedItem.clientId)
                      });
                      
                      setSelectedItem(null);
                      navigation.navigate('ServiceDetail', { publication: selectedItem });
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.title}>{selectedItem.title}</Text>
                    <Text style={styles.category}>{selectedItem.category}</Text>
                    {/* Nom de l'utilisateur */}
                    {selectedItem.prestataire && (
                      <Text style={{ color: Colors.textMuted, fontSize: 13, textAlign: 'center' }}>par {selectedItem.prestataire}</Text>
                    )}
                    {/* Date de publication */}
                    {selectedItem.createdAt && (
                      <Text style={{ color: Colors.textMuted, fontSize: 12, textAlign: 'center' }}>{
                        (() => {
                          let dateObj = null;
                          if (typeof selectedItem.createdAt === 'string' || typeof selectedItem.createdAt === 'number') {
                            dateObj = new Date(selectedItem.createdAt);
                          } else if (selectedItem.createdAt && typeof selectedItem.createdAt.toDate === 'function') {
                            dateObj = selectedItem.createdAt.toDate();
                          }
                          return dateObj && !isNaN(dateObj)
                            ? dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
                            : '';
                        })()
                      }</Text>
                    )}
                    {selectedItem.tarif && (
                      <Text style={styles.price}>{selectedItem.tarif}</Text>
                    )}
                    {selectedItem.budget && (
                      <Text style={styles.price}>{selectedItem.budget}</Text>
                    )}
                    {selectedItem.description && (
                      <Text style={styles.desc}>{selectedItem.description}</Text>
                    )}
                    {getIsPremium(selectedItem) && (
                      <View style={{
                        backgroundColor: "#FFD700",
                        borderRadius: 6,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        marginTop: 8,
                        alignSelf: "center",
                      }}>
                        <Text style={{
                          color: "#8B7500",
                          fontWeight: "bold",
                          fontSize: 12,
                          textAlign: 'center'
                        }}>
                          PREMIUM ⭐
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.closeBtn} 
                    onPress={() => {
                      setSelectedItem(null);
                      setSelectedLocationPubs([]);
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>Fermer</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        )}
      </View>
    );
}

const styles = StyleSheet.create({
  // ✅ STYLES POUR L'ÉCRAN DE FILTRES
  filterContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  filterHeader: {
    backgroundColor: Colors.primary,
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.white,
    flex: 1,
    textAlign: 'center',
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
  headerPlaceholder: {
    width: 44,
  },
  filterContent: {
    flex: 1,
  },
  filterScrollContent: {
    padding: 20,
  },
  filterCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  filterIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  filterMainTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: 12,
  },
  filterSubtitle: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  filterOptions: {
    width: '100%',
    gap: 16,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight,
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  filterOptionSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  filterOptionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  filterOptionContent: {
    flex: 1,
  },
  filterOptionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: 4,
  },
  filterOptionTitleSelected: {
    color: Colors.white,
  },
  filterOptionDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  filterOptionDescSelected: {
    color: Colors.textLight,
  },
  filterActions: {
    width: '100%',
    marginTop: 24,
  },
  changeFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondaryLight,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  changeFilterText: {
    fontSize: 16,
    color: Colors.primary,
    fontWeight: '600',
    marginLeft: 8,
  },

  // ✅ STYLES POUR LA SÉLECTION DES CATÉGORIES
  categoriesGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  categoryOption: {
    width: '47%',
    backgroundColor: Colors.secondaryLight,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    marginBottom: 16,
    minHeight: 120,
  },
  categoryOptionSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  categoryIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryIconContainerSelected: {
    backgroundColor: Colors.primaryDark,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
    textAlign: 'center',
  },
  categoryTextSelected: {
    color: Colors.white,
  },

  // ✅ STYLES POUR LA CARTE
  mapTopBar: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 1000,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
  },
  mapBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapTopInfo: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  mapTopText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.primary,
    textAlign: 'center',
  },
  mapTopSubtext: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  mapRefreshButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ✅ STYLES POUR LA PAGINATION
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 16,
    paddingHorizontal: 8,
  },
  paginationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 80,
  },
  paginationButtonDisabled: {
    backgroundColor: Colors.textMuted,
  },
  paginationButtonText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 14,
    marginHorizontal: 4,
  },
  paginationButtonTextDisabled: {
    color: Colors.lightGray,
  },
  pageIndicator: {
    backgroundColor: Colors.secondaryLight,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  pageIndicatorText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.primary,
  },

  // ✅ STYLES EXISTANTS AMÉLIORÉS
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.primary,
    marginTop: 16,
    textAlign: 'center',
  },
  loadingSubtext: {
    fontSize: 14,
    color: Colors.textMuted,
    marginTop: 8,
    textAlign: 'center',
  },

  // ✅ STYLES POUR L'ÉTAT VIDE
  emptyStateContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  emptyStateContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  emptyStateIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: 16,
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  emptyStateActions: {
    width: '100%',
    gap: 16,
  },
  emptyStateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyStateButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
  },
  emptyStateButtonSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondaryLight,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: 8,
  },
  emptyStateButtonSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },


  // STYLES EXISTANTS AMÉLIORÉS
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    alignItems: 'center',
    maxHeight: '85%', // ✅ Limiter la hauteur pour les performances
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: Colors.primary,
    textAlign: 'center',
  },
  category: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 8,
    textAlign: 'center',
  },
  price: {
    fontSize: 16,
    color: '#e67e22',
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  desc: {
    fontSize: 14,
    color: '#2c3e50',
    marginBottom: 16,
    textAlign: 'center',
  },
  closeBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
