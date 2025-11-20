import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  setDoc,
  doc,
  serverTimestamp,
  getDocs,
  getDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  orderBy,
  limit as fsLimit,
  startAfter,
} from "firebase/firestore";
import { auth, db, COLLECTIONS } from "../firebase";
import { villePerformanceManager } from "../utils/VillePerformanceOptimizer";
import dataCleanerInstance from "../utils/DataCleaner";

// ✅ CRÉER LE CONTEXTE OPTIMISÉ VILLE
const AppContext = createContext();

// ✅ HOOK POUR UTILISER LE CONTEXTE
export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp doit être utilisé dans AppProvider");
  }
  return context;
};

// Configuration pour usage ville
const VILLE_CONFIG = {
  PUBLICATIONS_PER_PAGE: 15,
  PRELOAD_THRESHOLD: 3, // Précharger quand il reste 3 éléments
  MAX_MEMORY_PUBLICATIONS: 100,
  BACKGROUND_SYNC_INTERVAL: 300000, // 5 minutes (était 30 secondes)
  CACHE_CLEANUP_INTERVAL: 600000, // 10 minutes pour le nettoyage de cache
  SEARCH_DEBOUNCE: 300, // 300ms de délai pour la recherche
};

const createSafeUser = (firebaseUser, userData = {}) => {
  return {
    id: firebaseUser.uid,
    nom: userData.nom || userData.name || "",
    email: firebaseUser.email || userData.email || "",
    passwordHash: userData.passwordHash || "",
    phone: userData.phone || "",
    telephone: userData.telephone || userData.phone || "",
    reviews: Array.isArray(userData.reviews) ? userData.reviews : [],
    averageRating: Number(userData.averageRating) || 0,
    rating: typeof userData.rating === 'number' ? userData.rating : undefined,
    totalReviews: typeof userData.totalReviews === 'number' ? userData.totalReviews : undefined,
    totalPublications: typeof userData.totalPublications === 'number' ? userData.totalPublications : 0,
    avatar: userData.avatar || (firebaseUser.email || "U").charAt(0).toUpperCase(),
    createdAt: userData.createdAt || new Date(),
    isPremium: userData.isPremium || false,
    profileCompleted: userData.profileCompleted === true, // Ajouté
  };
};

const createSafePublication = (doc) => {
  try {
    const data = doc.data();
    let isPremium = data.isPremium || (data.clientInfo && data.clientInfo.isPremium) || false;
    let auteurNom = "";
    if (!auteurNom) {
      auteurNom = data.prestataire || (data.clientInfo ? data.clientInfo.nom : "");
    }
    return {
      id: doc.id,
      userId: data.userId || data.clientId || "",
      title: data.title || "",
      category: data.category || "",
      location: data.location || data.zone || "",
      price: data.price || data.budget || "À négocier",
      description: data.description || "",
      createdAt: data.createdAt || data.dateCreation || new Date(),
      type: data.type || (data.clientId ? "propose" : "cherche"),
      isPremium,
      prestataire: auteurNom,
      ville: data.ville || "",
      zone: data.zone || "",
      quartier: data.quartier || "",
      latitude: data.latitude,
      longitude: data.longitude,
    };
  } catch (error) {
    console.error("❌ Erreur createSafePublication:", error);
    return {
      id: doc.id || "error",
      userId: "",
      title: "",
      category: "",
      location: "",
      price: "À négocier",
      description: "",
      createdAt: new Date(),
      type: "cherche",
      isPremium: false,
      prestataire: "",
      ville: "",
      zone: "",
      quartier: "",
    };
  }
};

// ✅ PROVIDER OPTIMISÉ POUR USAGE VILLE
export function AppProvider({ children }) {
  // =================== ÉTATS DE BASE ===================
  const [user, setUser] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [userType, setUserType] = useState("utilisateur");
  const [services, setServices] = useState([]);
  
  // =================== ÉTATS PUBLICATIONS OPTIMISÉS ===================
  const [publications, setPublications] = useState([]);
  const [pubsPageSize] = useState(VILLE_CONFIG.PUBLICATIONS_PER_PAGE);
  const [pubsLastDoc, setPubsLastDoc] = useState(null);
  const [pubsHasMore, setPubsHasMore] = useState(true);
  const [pubsLoading, setPubsLoading] = useState(false);
  const [usersMap, setUsersMap] = useState({});
  const [currentPage, setCurrentPage] = useState(0);
  
  // =================== ÉTATS PERFORMANCE ===================
  const [performanceStats, setPerformanceStats] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredPublications, setFilteredPublications] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  // =================== LISTENERS AUTH OPTIMISÉ ===================
  useEffect(() => {
    console.log("🏙️ Démarrage AppContext optimisé pour usage ville...");

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        setIsLoading(true);

        if (firebaseUser) {
          console.log("👤 Utilisateur Firebase détecté:", firebaseUser.email);

          try {
            const userSnapshot = await getDocs(
              query(
                collection(db, COLLECTIONS.USERS),
                where("id", "==", firebaseUser.uid)
              )
            );

            let userData = createSafeUser(firebaseUser);

            if (!userSnapshot.empty) {
              const userDoc = userSnapshot.docs[0];
              const rawData = userDoc.data();
              userData = createSafeUser(firebaseUser, rawData);
              console.log("✅ Données utilisateur chargées depuis Firestore");
            } else {
              console.log("⚠️ Utilisateur non trouvé dans Firestore");
            }

            setUser(userData);
            setIsLoggedIn(true);
            await AsyncStorage.setItem("current_user", JSON.stringify(userData));

            // ✅ RÉCUPÉRER LE TYPE DE PROFIL SAUVEGARDÉ
            try {
              const savedUserType = await AsyncStorage.getItem("user_type");
              if (savedUserType && (savedUserType === "utilisateur" || savedUserType === "prestataire")) {
                setUserType(savedUserType);
              }
            } catch (typeError) {
              console.warn("⚠️ Erreur récupération type profil:", typeError);
            }
          } catch (userError) {
            console.error("❌ Erreur récupération utilisateur:", userError);
            const minimalUser = createSafeUser(firebaseUser);
            setUser(minimalUser);
            setIsLoggedIn(true);
          }
        } else {
          console.log("🔄 Aucun utilisateur Firebase connecté");
          setUser(null);
          setIsLoggedIn(false);
          await AsyncStorage.removeItem("current_user");
        }
      } catch (error) {
        console.error("❌ Erreur listener auth:", error);
      } finally {
        setIsLoading(false);
        setIsInitialized(true);
      }
    });

    return () => {
      try {
        unsubscribeAuth();
      } catch (error) {
        console.error("❌ Erreur arrêt listener auth:", error);
      }
    };
  }, []);

  // =================== CHARGEMENT PUBLICATIONS OPTIMISÉ ===================
  const loadInitialPublications = useCallback(async () => {
    if (!user || !user.id) {
      console.log("⚠️ Utilisateur non authentifié - abandon du chargement initial");
      setPublications([]);
      setPubsLoading(false);
      return;
    }
    
    try {
      setPubsLoading(true);
      console.log("🏙️ Chargement publications optimisé pour ville...");
      
      // Vérifier cache d'abord
      const cachedResult = await villePerformanceManager.getPublications(0);
      
      if (cachedResult.publications) {
        console.log(`📚 Publications chargées depuis cache (${cachedResult.responseTime}ms)`);
        setPublications(cachedResult.publications);
        setCurrentPage(0);
        
        // Charger utilisateurs pour ces publications
        await loadUsersForPublications(cachedResult.publications);
        
        // Mettre à jour les stats
        setPerformanceStats(villePerformanceManager.getStats());
        return;
      }
      
      // Sinon requête Firebase
      setPubsLastDoc(null);
      setPubsHasMore(true);
      setCurrentPage(0);
      
      const q = query(
        collection(db, COLLECTIONS.PUBLICATIONS),
        orderBy('createdAt', 'desc'),
        fsLimit(pubsPageSize)
      );
      
      const snapshot = await getDocs(q);
      const publicationsData = snapshot.docs.map((doc) => createSafePublication(doc));
      
      setPublications(publicationsData);
      setPubsLastDoc(snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null);
      setPubsHasMore(snapshot.docs.length === pubsPageSize);
      
      // Mettre en cache
      await villePerformanceManager.cachePublications(publicationsData, 0);
      
      console.log(`📄 Publications initiales chargées: ${publicationsData.length}`);
      
      // Charger les utilisateurs pour ces publications
      await loadUsersForPublications(publicationsData);
      
      // Mettre à jour les stats
      setPerformanceStats(villePerformanceManager.getStats());
      
    } catch (error) {
      console.error("❌ Erreur chargement publications optimisé:", error);
      setPublications([]);
    } finally {
      setPubsLoading(false);
    }
  }, [user, pubsPageSize]);

  // =================== PAGINATION OPTIMISÉE ===================
  const fetchMorePublications = useCallback(async () => {
    if (!user || !user.id || !pubsHasMore || pubsLoading) {
      return { success: false, reason: 'conditions_not_met' };
    }
    
    try {
      setPubsLoading(true);
      const nextPage = currentPage + 1;
      
      console.log(`🏙️ Chargement page ${nextPage}...`);
      
      // Vérifier cache d'abord
      const cachedResult = await villePerformanceManager.getPublications(nextPage);
      
      if (cachedResult.publications) {
        console.log(`📚 Page ${nextPage} chargée depuis cache (${cachedResult.responseTime}ms)`);
        setPublications(prev => [...prev, ...cachedResult.publications]);
        setCurrentPage(nextPage);
        
        await loadUsersForPublications(cachedResult.publications);
        setPerformanceStats(villePerformanceManager.getStats());
        
        return { success: true, added: cachedResult.publications.length, fromCache: true };
      }
      
      // Sinon requête Firebase
      const q = pubsLastDoc 
        ? query(
            collection(db, COLLECTIONS.PUBLICATIONS),
            orderBy('createdAt', 'desc'),
            startAfter(pubsLastDoc),
            fsLimit(pubsPageSize)
          )
        : query(
            collection(db, COLLECTIONS.PUBLICATIONS),
            orderBy('createdAt', 'desc'),
            fsLimit(pubsPageSize)
          );
      
      const snapshot = await getDocs(q);
      const newPublications = snapshot.docs.map((doc) => createSafePublication(doc));
      
      setPublications(prev => [...prev, ...newPublications]);
      setPubsLastDoc(snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : pubsLastDoc);
      setPubsHasMore(snapshot.docs.length === pubsPageSize);
      setCurrentPage(nextPage);
      
      // Mettre en cache
      await villePerformanceManager.cachePublications(newPublications, nextPage);
      
      console.log(`📄 Page ${nextPage} chargée: ${newPublications.length} nouvelles publications`);
      
      await loadUsersForPublications(newPublications);
      setPerformanceStats(villePerformanceManager.getStats());
      
      return { success: true, added: newPublications.length, fromCache: false };
      
    } catch (error) {
      console.error("❌ Erreur chargement publications supplémentaires:", error);
      setPubsHasMore(false);
      return { success: false, error: error.message };
    } finally {
      setPubsLoading(false);
    }
  }, [user, pubsHasMore, pubsLoading, pubsLastDoc, pubsPageSize, currentPage]);

  // =================== UTILISATEURS OPTIMISÉS ===================
  const loadUsersForPublications = useCallback(async (publications) => {
    try {
      const userIds = [...new Set(
        publications
          .map(pub => pub.userId)
          .filter(id => id && !usersMap[id])
      )];
      
      if (userIds.length === 0) return;
      
      console.log(`👥 Chargement ${userIds.length} utilisateurs optimisé...`);
      
      // Utiliser le cache optimisé
      const { cachedUsers, missingIds } = await villePerformanceManager.getUsers(userIds);
      
      // Mettre à jour avec les utilisateurs cachés
      if (Object.keys(cachedUsers).length > 0) {
        setUsersMap(prev => ({ ...prev, ...cachedUsers }));
        console.log(`👥 ${Object.keys(cachedUsers).length} utilisateurs depuis cache`);
      }
      
      // Charger les utilisateurs manquants depuis Firebase
      if (missingIds.length > 0) {
        console.log(`🔄 Chargement ${missingIds.length} utilisateurs depuis Firebase...`);
        
        const batchSize = 10; // Limite Firestore
        const newUsers = {};
        
        for (let i = 0; i < missingIds.length; i += batchSize) {
          const batch = missingIds.slice(i, i + batchSize);
          const q = query(
            collection(db, COLLECTIONS.USERS),
            where('__name__', 'in', batch)
          );
          
          const snapshot = await getDocs(q);
          snapshot.docs.forEach(doc => {
            newUsers[doc.id] = { id: doc.id, ...doc.data() };
          });
        }
        
        if (Object.keys(newUsers).length > 0) {
          setUsersMap(prev => ({ ...prev, ...newUsers }));
          
          // Mettre en cache les nouveaux utilisateurs
          await villePerformanceManager.cacheUsers(newUsers);
          
          console.log(`👥 ${Object.keys(newUsers).length} nouveaux utilisateurs chargés et cachés`);
        }
      }
      
    } catch (error) {
      console.error("❌ Erreur chargement utilisateurs optimisé:", error);
    }
  }, [usersMap]);

  // =================== RECHERCHE OPTIMISÉE ===================
  const performSearch = useCallback(async (query) => {
    if (!query || query.length < 2) {
      setFilteredPublications(publications);
      setIsSearching(false);
      return;
    }
    
    try {
      setIsSearching(true);
      console.log(`🔍 Recherche optimisée: "${query}"`);
      
      const { results, responseTime } = await villePerformanceManager.search(query, publications);
      
      setFilteredPublications(results);
      console.log(`🔍 ${results.length} résultats trouvés en ${responseTime}ms`);
      
    } catch (error) {
      console.error("❌ Erreur recherche optimisée:", error);
      setFilteredPublications(publications);
    } finally {
      setIsSearching(false);
    }
  }, [publications]);

  // Débounce pour la recherche
  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      performSearch(searchQuery);
    }, VILLE_CONFIG.SEARCH_DEBOUNCE);
    
    return () => clearTimeout(debounceTimer);
  }, [searchQuery, performSearch]);

  // =================== INITIALISATION OPTIMISÉE ===================
  useEffect(() => {
    if (!isInitialized || !user) {
      return;
    }

    console.log("🏙️ Démarrage chargement optimisé pour ville...");
    loadInitialPublications();
    
    // Démarrer le nettoyage automatique des données anciennes
    dataCleanerInstance.startAutoCleanup(user?.id).then((cleanupResult) => {
      if (cleanupResult) {
        console.log("🧹 Nettoyage automatique exécuté:", cleanupResult);
      }
    }).catch((error) => {
      console.error("❌ Erreur nettoyage automatique:", error);
    });
    
    // Nettoyage automatique du cache (moins fréquent)
    const cacheCleanupInterval = setInterval(async () => {
      await villePerformanceManager.cleanup();
    }, VILLE_CONFIG.CACHE_CLEANUP_INTERVAL);
    
    // Nettoyage périodique des données anciennes (séparé)
    const dataCleanupInterval = setInterval(async () => {
      try {
        await dataCleanerInstance.startAutoCleanup(user?.id);
      } catch (error) {
        console.warn("⚠️ Erreur nettoyage périodique:", error);
      }
    }, VILLE_CONFIG.BACKGROUND_SYNC_INTERVAL);
    
    return () => {
      clearInterval(cacheCleanupInterval);
      clearInterval(dataCleanupInterval);
    };
  }, [isInitialized, user, loadInitialPublications]);

  // =================== CONVERSATIONS (INCHANGÉ) ===================
  useEffect(() => {
    if (!isInitialized || !user) {
      return;
    }

    const unsubscribeConversations = onSnapshot(
      query(
        collection(db, COLLECTIONS.CONVERSATIONS),
        where("participants", "array-contains", user.id)
      ),
      (snapshot) => {
        try {
          const conversationsData = snapshot.docs.map((doc) => {
            const data = doc.data();
            
            // ✅ DEBUG: Log des données de conversation
            console.log('💬 CONVERSATION DEBUG:', {
              conversationId: doc.id,
              participants: data.participants,
              unreadCount: data.unreadCount,
              unreadForUser: data.unreadCount?.[user.id],
              lastMessage: data.lastMessage
            });
            
            const otherUserId = data.participants?.find((id) => id !== user.id);
            
            let otherUserName = "Utilisateur";
            let otherUserEmail = "";
            let otherUser = {};
            
            if (data.participants && Array.isArray(data.participants)) {
              const otherId = data.participants.find(id => id !== user.id);
              if (data.providerInfo && data.providerInfo.id === otherId) {
                otherUserName = data.providerInfo.nom || data.providerInfo.name || data.providerInfo.email?.split('@')[0] || "Prestataire";
                otherUserEmail = data.providerInfo.email || "";
                otherUser = data.providerInfo;
              } else if (data.clientInfo && data.clientInfo.id === otherId) {
                otherUserName = data.clientInfo.nom || data.clientInfo.name || data.clientInfo.email?.split('@')[0] || "Client";
                otherUserEmail = data.clientInfo.email || "";
                otherUser = data.clientInfo;
              } else if (data.providerInfo && data.clientInfo) {
                if (user.id === data.providerInfo.id) {
                  otherUserName = data.clientInfo.nom || data.clientInfo.name || data.clientInfo.email?.split('@')[0] || "Client";
                  otherUserEmail = data.clientInfo.email || "";
                  otherUser = data.clientInfo;
                } else {
                  otherUserName = data.providerInfo.nom || data.providerInfo.name || data.providerInfo.email?.split('@')[0] || "Prestataire";
                  otherUserEmail = data.providerInfo.email || "";
                  otherUser = data.providerInfo;
                }
              } else if (data.otherUserName) {
                otherUserName = data.otherUserName;
                otherUserEmail = data.otherUserEmail || "";
                otherUser = data.otherUser || {};
              }
            }

            return {
              id: doc.id,
              participants: data.participants || [],
              serviceId: data.serviceId || "",
              serviceTitle: data.serviceTitle || "Service",
              lastMessage: data.lastMessage || "",
              lastMessageTime: data.lastMessageTime || data.updatedAt || null,
              updatedAt: data.updatedAt || null,
              createdAt: data.createdAt || null,
              // ✅ CORRECTION: Conserver l'objet unreadCount complet
              unreadCount: data.unreadCount || {},
              location: data.location || data.serviceLocation || data.publicationLocation || data.zone || data.quartier || "",
              otherUserName: otherUserName,
              otherUserEmail: otherUserEmail,
              otherUser: otherUser,
            };
          });

          conversationsData.sort((a, b) => {
            const dateA = a.updatedAt?.toDate?.() || new Date(0);
            const dateB = b.updatedAt?.toDate?.() || new Date(0);
            return dateB - dateA;
          });

          setConversations(conversationsData);
        } catch (convError) {
          console.error("❌ Erreur traitement conversations:", convError);
          setConversations([]);
        }
      },
      (error) => {
        console.error("❌ Erreur listener conversations:", error);
        setConversations([]);
      }
    );

    return () => {
      try {
        unsubscribeConversations();
      } catch (error) {
        console.error("❌ Erreur arrêt listener conversations:", error);
      }
    };
  }, [isInitialized, user]);

  // =================== FONCTIONS UTILITAIRES OPTIMISÉES ===================
  
  const refreshPublications = useCallback(async (forceClearCache = false) => {
    console.log("🔄 Rafraîchissement optimisé des publications...");
    
    // Vider le cache seulement si nécessaire ou forcé
    if (forceClearCache) {
      console.log("🧹 Vidage cache forcé pour refresh");
      await villePerformanceManager.publicationsCache.clear();
    }
    
    setPublications([]);
    setCurrentPage(0);
    setPubsLastDoc(null);
    setPubsHasMore(true);
    
    await loadInitialPublications();
    
    return { success: true, count: publications.length };
  }, [loadInitialPublications, publications.length]);

  const searchPublications = useCallback((query) => {
    setSearchQuery(query);
  }, []);

  const getOptimizedPublications = useMemo(() => {
    return searchQuery ? filteredPublications : publications;
  }, [searchQuery, filteredPublications, publications]);

  // =================== STATS PERFORMANCE ===================
  const getPerformanceStats = useCallback(() => {
    return {
      ...performanceStats,
      publicationsCount: publications.length,
      usersCount: Object.keys(usersMap).length,
      currentPage,
      isSearching,
      searchResultsCount: filteredPublications.length
    };
  }, [performanceStats, publications.length, usersMap, currentPage, isSearching, filteredPublications.length]);

  // =================== FONCTIONS AUTH ET AUTRES (INCHANGÉES) ===================
  
  const register = async (userData) => {
    let firebaseUser = null;
    try {
      setIsLoading(true);
      const cleanEmail = (userData.email || '').trim().toLowerCase();
      const password = userData.password;

      const result = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      firebaseUser = result.user;
      // Envoi de l'email de vérification
      if (firebaseUser && !firebaseUser.emailVerified) {
        await firebaseUser.sendEmailVerification();
        Alert.alert(
          'Vérification requise',
          "Un email de vérification vient d'être envoyé. Veuillez cliquer sur le lien dans l'email pour activer votre compte."
        );
      }

      const userId = firebaseUser.uid;
      const userDoc = {
        id: userId,
        nom: userData.nom || userData.name || cleanEmail.split('@')[0] || '',
        email: cleanEmail,
        phone: userData.phone || userData.telephone || '',
        createdAt: serverTimestamp(),
        isPremium: false,
        totalPublications: 0,
        totalReviews: 0,
        averageRating: 0,
      };

      await setDoc(doc(db, COLLECTIONS.USERS, userId), userDoc);

      // Déconnexion immédiate après inscription pour forcer la vérification
      await signOut(auth);
      setUser(null);
      setIsLoggedIn(false);
      await AsyncStorage.removeItem('current_user');
      return true;
    } catch (error) {
      console.error("❌ Erreur inscription Firebase:", error);

      // Si le compte Firebase Auth a été créé mais que l'écriture Firestore a échoué
      if (firebaseUser && error.code !== "auth/email-already-in-use") {
        try {
          console.log("🧹 Nettoyage compte orphelin...");
          const { deleteUser } = require('firebase/auth');
          await deleteUser(firebaseUser);
          console.log("✅ Compte orphelin supprimé");
        } catch (deleteError) {
          console.warn("⚠️ Impossible de supprimer le compte orphelin:", deleteError);
        }
      }

      let errorMessage = "Impossible de créer le compte.";
      if (error.code === "auth/email-already-in-use") {
        errorMessage = `L'email ${(userData && userData.email) || ''} est déjà utilisé. Si vous venez de créer ce compte, essayez de vous connecter à la place.`;
      } else if (error.code === "auth/weak-password") {
        errorMessage = "Le mot de passe doit faire au moins 6 caractères.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "L'adresse email n'est pas valide.";
      }
      Alert.alert("Erreur inscription", errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      setIsLoading(true);
      const cleanEmail = email.trim().toLowerCase();
      const result = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const firebaseUser = result.user;
      // Vérification de l'email
      if (!firebaseUser.emailVerified) {
        await signOut(auth);
        Alert.alert(
          'Vérification requise',
          "Votre email n'a pas encore été vérifié. Veuillez cliquer sur le lien reçu par email pour activer votre compte."
        );
        return false;
      }
      return true;
    } catch (error) {
      let errorMessage = "Impossible de se connecter.";
      if (error.code === "auth/user-not-found") {
        errorMessage = "Aucun compte trouvé avec cet email.";
      } else if (error.code === "auth/wrong-password") {
        errorMessage = "Mot de passe incorrect.";
      }
      Alert.alert("Erreur de connexion", errorMessage);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      await AsyncStorage.removeItem("current_user");
      
      // Nettoyer le cache
      await villePerformanceManager.publicationsCache.clear();
      await villePerformanceManager.usersCache.clear();
      
      setIsLoggedIn(false);
      setUser(null);
      setUserType("utilisateur");
      setPublications([]);
      setConversations([]);
      setServices([]);
      setUsersMap({});
      setPubsLoading(false);
      setPubsHasMore(true);
      setPubsLastDoc(null);
      setCurrentPage(0);
      setSearchQuery("");
      setFilteredPublications([]);
      
      console.log("✅ Déconnexion réussie - cache nettoyé");
    } catch (error) {
      console.error("❌ Erreur déconnexion:", error);
    }
  };

  // =================== GESTION PROFIL UTILISATEUR ===================
  // Met à jour toutes les publications existantes de l'utilisateur en premium
  const batchUpdatePublicationsToPremium = async (userId) => {
    try {
      const pubsQuery = query(
        collection(db, COLLECTIONS.PUBLICATIONS),
        where("userId", "==", userId),
        where("isPremium", "==", false)
      );
      const pubsSnap = await getDocs(pubsQuery);
      const batchSize = 20;
      let count = 0;
      for (let i = 0; i < pubsSnap.docs.length; i += batchSize) {
        const batch = pubsSnap.docs.slice(i, i + batchSize);
        const batchPromises = batch.map(docSnap => updateDoc(doc(db, COLLECTIONS.PUBLICATIONS, docSnap.id), { isPremium: true }));
        await Promise.all(batchPromises);
        count += batch.length;
      }
      if (count > 0) {
        console.log(`✅ ${count} publications mises à jour en premium`);
      }
      return { success: true, count };
    } catch (e) {
      console.error('❌ Erreur batchUpdatePublicationsToPremium:', e);
      return { success: false, error: e.message };
    }
  };

  const batchUpdatePublicationsToNotPremium = async (userId) => {
    try {
      const pubsQuery = query(
        collection(db, COLLECTIONS.PUBLICATIONS),
        where("userId", "==", userId),
        where("isPremium", "==", true)
      );
      const pubsSnap = await getDocs(pubsQuery);
      const batchSize = 20;
      let count = 0;
      for (let i = 0; i < pubsSnap.docs.length; i += batchSize) {
        const batch = pubsSnap.docs.slice(i, i + batchSize);
        const batchPromises = batch.map(docSnap => updateDoc(doc(db, COLLECTIONS.PUBLICATIONS, docSnap.id), { isPremium: false }));
        await Promise.all(batchPromises);
        count += batch.length;
      }
      if (count > 0) {
        console.log(`✅ ${count} publications repassées en gratuit`);
      }
      return { success: true, count };
    } catch (e) {
      console.error('❌ Erreur batchUpdatePublicationsToNotPremium:', e);
      return { success: false, error: e.message };
    }
  };

  const updateUserProfile = async (updates) => {
    try {
      if (!user || !user.id) {
        throw new Error("Utilisateur non connecté");
      }
      const userRef = doc(db, COLLECTIONS.USERS, user.id);
      let updatesToApply = { ...updates };
      if (
        (typeof updates.nom === 'string' && updates.nom.trim() !== '') &&
        (typeof updates.phone === 'string' && updates.phone.trim() !== '')
      ) {
        updatesToApply.profileCompleted = true;
      }

      // Vérifier si le document utilisateur existe
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        // Création du document utilisateur (première connexion Apple)
        const userDoc = {
          id: user.id,
          email: user.email,
          nom: updatesToApply.nom || user.nom || '',
          phone: updatesToApply.phone || user.phone || '',
          isPremium: false,
          createdAt: new Date().toISOString(),
          profileCompleted: true,
        };
        await setDoc(userRef, userDoc);
        setUser({ ...user, ...userDoc });
        await AsyncStorage.setItem("current_user", JSON.stringify({ ...user, ...userDoc }));
        console.log("✅ Document utilisateur créé (Apple login)", userDoc);
        return { success: true };
      }

      // Si l'utilisateur devient premium, mettre à jour toutes ses publications
      if (updatesToApply.isPremium === true && !user.isPremium) {
        await batchUpdatePublicationsToPremium(user.id);
        await refreshPublications(true);
      }
      // Si l'utilisateur repasse en gratuit, mettre à jour toutes ses publications
      if (updatesToApply.isPremium === false && user.isPremium) {
        await batchUpdatePublicationsToNotPremium(user.id);
        await refreshPublications(true);
      }
      await updateDoc(userRef, updatesToApply);
      // Recharger le user depuis Firestore pour avoir la valeur à jour
      const userSnap2 = await getDoc(userRef);
      let updatedUser = { ...user, ...updatesToApply };
      if (userSnap2.exists()) {
        updatedUser = { ...user, ...userSnap2.data() };
      }
      setUser(updatedUser);
      await AsyncStorage.setItem("current_user", JSON.stringify(updatedUser));
      console.log("✅ Profil utilisateur mis à jour:", updatesToApply);
      return { success: true };
    } catch (error) {
      console.error("❌ Erreur updateUserProfile:", error);
      return { success: false, error: error.message };
    }
  };

  // =================== FONCTIONS CONVERSATIONS ===================
  
  const sendMessage = async (conversationId, messageText) => {
    try {
      if (!user || !user.id) {
        throw new Error("Utilisateur non connecté");
      }

      if (!conversationId || !messageText.trim()) {
        throw new Error("Conversation ID et message requis");
      }

      // Créer le message
      const messageData = {
        conversationId,
        senderId: user.id,
        senderName: user.nom || user.name || user.email,
        text: messageText.trim(),
        timestamp: serverTimestamp(),
        createdAt: serverTimestamp(),
        read: false
      };

      const messagesRef = collection(db, COLLECTIONS.MESSAGES);
      const messageDoc = await addDoc(messagesRef, messageData);

      // Récupérer la conversation pour identifier l'autre utilisateur
      const conversationRef = doc(db, COLLECTIONS.CONVERSATIONS, conversationId);
      const conversationDoc = await getDoc(conversationRef);
      
      if (!conversationDoc.exists()) {
        throw new Error("Conversation introuvable");
      }
      
      const conversationData = conversationDoc.data();
      const otherUserId = conversationData.participants?.find(id => id !== user.id);
      
      if (!otherUserId) {
        throw new Error("Autre utilisateur introuvable dans la conversation");
      }
      
      // ✅ CORRECTION: Incrémenter le compteur pour le destinataire
      const currentUnreadCount = conversationData.unreadCount || {};
      const otherUserUnreadCount = (currentUnreadCount[otherUserId] || 0) + 1;
      
      console.log(`📨 Incrémentation unreadCount pour ${otherUserId}: ${otherUserUnreadCount}`);
      
      // Mettre à jour la conversation avec le dernier message
      await updateDoc(conversationRef, {
        lastMessage: messageText.trim(),
        lastMessageTime: serverTimestamp(),
        updatedAt: serverTimestamp(),
        [`unreadCount.${user.id}`]: 0, // Reset le compteur pour l'expéditeur
        [`unreadCount.${otherUserId}`]: otherUserUnreadCount, // ✅ Incrémenter pour le destinataire
      });

      console.log("📨 Message envoyé:", messageDoc.id);

      return {
        success: true,
        messageId: messageDoc.id
      };

    } catch (error) {
      console.error("❌ Erreur sendMessage:", error);
      return {
        success: false,
        error: error.message
      };
    }
  };

  const markAsRead = async (conversationId) => {
    try {
      if (!user || !user.id || !conversationId) {
        return { success: false, error: "Paramètres manquants" };
      }

      const conversationRef = doc(db, COLLECTIONS.CONVERSATIONS, conversationId);
      await updateDoc(conversationRef, {
        [`unreadCount.${user.id}`]: 0
      });

      return { success: true };

    } catch (error) {
      console.error("❌ Erreur markAsRead:", error);
      return { success: false, error: error.message };
    }
  };

  // =================== FONCTION AVIS UTILISATEUR ===================
  const updateUserRating = async (userId, publicationId, reviewData) => {
    if (!user?.id || !userId || !publicationId || !reviewData?.rating) {
      return { success: false, error: "Données manquantes pour l'avis" };
    }

    try {
      console.log('⭐ AVIS - Tentative d\'ajout:', {
        fromUser: user.id,
        toUser: userId,
        publicationId,
        rating: reviewData.rating,
        text: reviewData.text
      });

      // Créer l'avis dans la collection reviews
      const reviewRef = doc(collection(db, 'reviews'));
      const reviewDoc = {
        fromUserId: user.id,
        userId: userId,
        publicationId: publicationId,
        rating: reviewData.rating,
        createdAt: serverTimestamp()
      };

      // Ajouter le texte seulement s'il existe et n'est pas vide
      if (reviewData.text && reviewData.text.trim()) {
        reviewDoc.text = reviewData.text.trim();
      }

      // Ajouter conversationId seulement s'il existe
      if (reviewData.conversationId) {
        reviewDoc.conversationId = reviewData.conversationId;
      }

      await setDoc(reviewRef, reviewDoc);
      console.log('✅ AVIS - Ajouté avec succès:', reviewRef.id);

      // Recalculer et mettre à jour les stats de l'utilisateur noté
      const userRef = doc(db, COLLECTIONS.USERS, userId);
      const reviewsQuery = query(
        collection(db, 'reviews'),
        where('userId', '==', userId) // Changé de toUserId à userId
      );
      
      const reviewsSnapshot = await getDocs(reviewsQuery);
      const allReviews = reviewsSnapshot.docs.map(doc => doc.data());
      
      const totalRating = allReviews.reduce((sum, review) => sum + review.rating, 0);
      const averageRating = allReviews.length > 0 ? totalRating / allReviews.length : 0;
      
      await updateDoc(userRef, {
        averageRating: averageRating,
        totalReviews: allReviews.length,
        lastReviewUpdate: serverTimestamp()
      });
      
      console.log('✅ AVIS - Stats mises à jour:', { userId, averageRating, totalReviews: allReviews.length });
      
      return { success: true, reviewId: reviewRef.id };
      
    } catch (error) {
      console.error('❌ AVIS - Erreur:', error);
      
      if (error.code === 'permission-denied') {
        return { success: false, error: "Permissions insuffisantes pour ajouter l'avis" };
      }
      
      return { success: false, error: error.message || "Erreur lors de l'ajout de l'avis" };
    }
  };
  
  const createConversation = async (service, otherUserId) => {
    try {
      if (!user || !user.id) {
        throw new Error("Utilisateur non connecté");
      }

      if (!otherUserId) {
        throw new Error("ID utilisateur destinataire requis");
      }

      if (user.id === otherUserId) {
        throw new Error("Impossible de créer une conversation avec soi-même");
      }

      // Vérifier les limites de conversation pour les comptes non-premium
      if (!user.isPremium) {
        // Récupérer les données utilisateur les plus récentes
        const userRef = doc(db, COLLECTIONS.USERS, user.id);
        const userDoc = await getDoc(userRef);
        const userData = userDoc.exists() ? userDoc.data() : {};

        // Obtenir la date de début de semaine actuelle (lundi 00:00)
        const now = new Date();
        const dayOfWeek = now.getDay(); // 0 = dimanche, 1 = lundi, etc.
        const daysToMonday = (dayOfWeek === 0 ? 6 : dayOfWeek - 1); // Calcul pour obtenir lundi
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - daysToMonday);
        weekStart.setHours(0, 0, 0, 0);

        // Vérifier si on est dans une nouvelle semaine
        let conversationsThisWeek = userData.conversationsThisWeek || 0;
        let conversationsWeekStart = userData.conversationsWeekStart;
        
        if (conversationsWeekStart) {
          // Convertir le timestamp Firestore en Date si nécessaire
          if (typeof conversationsWeekStart === 'object' && conversationsWeekStart.toDate) {
            conversationsWeekStart = conversationsWeekStart.toDate();
          } else {
            conversationsWeekStart = new Date(conversationsWeekStart);
          }
          
          // Si c'est une nouvelle semaine, remettre le compteur à zéro
          if (conversationsWeekStart < weekStart) {
            conversationsThisWeek = 0;
            console.log('📅 Nouvelle semaine détectée - Remise à zéro du compteur de conversations');
          }
        }

        // Vérifier la limite de 4 conversations par semaine
        if (conversationsThisWeek >= 4) {
          throw new Error("LIMITE_CONVERSATIONS_ATTEINTE");
        }

        // Mettre à jour le compteur si on va créer une nouvelle conversation
        console.log(`💬 Conversations cette semaine: ${conversationsThisWeek}/4`);
      }

      // Vérifier si une conversation existe déjà entre ces deux utilisateurs pour ce service
      const conversationsRef = collection(db, COLLECTIONS.CONVERSATIONS);
      const existingConvQuery = query(
        conversationsRef,
        where("participants", "array-contains", user.id),
        where("serviceId", "==", service.id || "")
      );
      
      const existingConvSnapshot = await getDocs(existingConvQuery);
      
      // Vérifier s'il y a une conversation avec cet utilisateur spécifique
      const existingConversation = existingConvSnapshot.docs.find(doc => {
        const data = doc.data();
        return data.participants.includes(otherUserId);
      });

      if (existingConversation) {
        // Retourner la conversation existante
        return {
          success: true,
          conversationId: existingConversation.id,
          isNew: false
        };
      }

      // Récupérer les infos de l'autre utilisateur
      let otherUser = usersMap[otherUserId];
      
      if (!otherUser) {
        // Charger l'utilisateur depuis Firebase s'il n'est pas en cache
        try {
          const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, otherUserId));
          if (userDoc.exists()) {
            otherUser = { id: userDoc.id, ...userDoc.data() };
            // L'ajouter au cache
            setUsersMap(prev => ({ ...prev, [otherUserId]: otherUser }));
          }
        } catch (error) {
          console.warn("Erreur chargement utilisateur:", error);
        }
      }
      
      // Créer une nouvelle conversation
      const newConversationData = {
        participants: [user.id, otherUserId],
        serviceId: service.id || "",
        serviceTitle: service.title || service.name || "Service",
        serviceLocation: service.location || "",
        lastMessage: "",
        lastMessageTime: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        unreadCount: {
          [user.id]: 0,
          [otherUserId]: 0
        },
        // Infos du client (celui qui initie la conversation)
        clientInfo: {
          id: user.id,
          nom: user.nom || user.name || "",
          email: user.email || "",
          phone: user.phone || user.telephone || "",
          isPremium: user.isPremium || false
        },
        // Infos du prestataire (propriétaire du service)
        providerInfo: {
          id: otherUserId,
          nom: otherUser?.nom || otherUser?.name || "",
          email: otherUser?.email || "",
          phone: otherUser?.phone || otherUser?.telephone || "",
          isPremium: otherUser?.isPremium || false
        }
      };

      const docRef = await addDoc(conversationsRef, newConversationData);
      
      // Incrémenter le compteur de conversations pour les comptes non-premium
      if (!user.isPremium) {
        try {
          // Obtenir la date de début de semaine actuelle (lundi 00:00)
          const now = new Date();
          const dayOfWeek = now.getDay();
          const daysToMonday = (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
          const weekStart = new Date(now);
          weekStart.setDate(now.getDate() - daysToMonday);
          weekStart.setHours(0, 0, 0, 0);

          const userRef = doc(db, COLLECTIONS.USERS, user.id);
          const userDoc = await getDoc(userRef);
          const userData = userDoc.exists() ? userDoc.data() : {};

          let conversationsThisWeek = userData.conversationsThisWeek || 0;
          let conversationsWeekStart = userData.conversationsWeekStart;
          
          // Vérifier si c'est une nouvelle semaine
          if (conversationsWeekStart) {
            if (typeof conversationsWeekStart === 'object' && conversationsWeekStart.toDate) {
              conversationsWeekStart = conversationsWeekStart.toDate();
            } else {
              conversationsWeekStart = new Date(conversationsWeekStart);
            }
            
            if (conversationsWeekStart < weekStart) {
              conversationsThisWeek = 0;
            }
          }

          // Incrémenter le compteur
          conversationsThisWeek += 1;

          // Mettre à jour dans Firestore
          await updateDoc(userRef, {
            conversationsThisWeek: conversationsThisWeek,
            conversationsWeekStart: serverTimestamp()
          });

          console.log(`✅ Compteur mis à jour: ${conversationsThisWeek}/4 conversations cette semaine`);
        } catch (error) {
          console.warn("Erreur mise à jour compteur conversations:", error);
        }
      }
      
      console.log("✅ Conversation créée:", docRef.id);
      
      return {
        success: true,
        conversationId: docRef.id,
        isNew: true
      };

    } catch (error) {
      console.error("❌ Erreur createConversation:", error);
      return {
        success: false,
        error: error.message
      };
    }
  };

  // =================== AUTRES FONCTIONS (REPRENDRE DE L'ORIGINAL) ===================
  // [Toutes les autres fonctions comme addPublication, deletePublication, etc. restent identiques]
  
  const addPublication = async (publicationData) => {
    try {
      if (!user) throw new Error("Utilisateur non connecté");
      if (!publicationData.title || !publicationData.category) throw new Error("Titre et catégorie requis");

      const userRef = doc(db, COLLECTIONS.USERS, user.id);
      const newPubRef = doc(collection(db, COLLECTIONS.PUBLICATIONS));

      await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(userRef);
        const serverUserData = userSnap.exists() ? userSnap.data() : {};
        const isPremiumServer = Boolean(serverUserData.isPremium || user.isPremium);
        const totalPublications = (userSnap.exists() && typeof serverUserData.totalPublications === 'number') ? serverUserData.totalPublications : 0;
        const maxPublications = isPremiumServer ? 5 : 2; // 2 pour gratuit, 5 pour premium

        if (totalPublications >= maxPublications) {
          throw new Error(`Limite atteinte : vous pouvez créer au maximum ${maxPublications} publications${isPremiumServer ? ' avec le compte Premium' : ' avec le compte gratuit'}.

Pour créer une nouvelle publication, vous devez d'abord en supprimer une existante.

Rendez-vous dans votre profil puis "Voir mes publications" pour gérer vos annonces.`);
        }

        const newPublication = {
          userId: user.id,
          type: publicationData.type,
          title: publicationData.title.trim(),
          category: publicationData.category,
          location: publicationData.location || "",
          price: publicationData.price || "À négocier",
          description: publicationData.description?.trim() || "",
          createdAt: serverTimestamp(),
          isPremium: isPremiumServer, // ✅ Copier le statut premium de l'utilisateur
          ...(typeof publicationData.latitude !== 'undefined' ? { latitude: publicationData.latitude } : {}),
          ...(typeof publicationData.longitude !== 'undefined' ? { longitude: publicationData.longitude } : {}),
        };

        transaction.set(newPubRef, newPublication);
        transaction.update(userRef, { totalPublications: totalPublications + 1 });
      });

      console.log("🔄 Rafraîchissement automatique après ajout...");
      await refreshPublications(true); // Force le nettoyage du cache

      return { success: true, publicationId: newPubRef.id };
    } catch (error) {
      if (error && error.message && error.message.includes('Limite atteinte')) {
        Alert.alert('Limite atteinte', error.message);
        return { success: false, error: error.message };
      }
      console.error('❌ Erreur addPublication:', error);
      return { success: false, error: error.message };
    }
  };

  // =================== VALEUR DU CONTEXTE OPTIMISÉE ===================
  const value = {
    // États de base
    user,
    isLoggedIn,
    isLoading,
    isInitialized,
    userType: userType ?? "utilisateur",
    conversations,
    usersMap,
    // setUser et setIsLoggedIn retirés (accès dev supprimé)

    // Publications optimisées
    publications: getOptimizedPublications,
    pubsLoading,
    pubsHasMore,
    currentPage,

    // Recherche
    searchQuery,
    searchPublications,
    isSearching,

    // Performance
    performanceStats: getPerformanceStats(),

    // Fonctions auth
    register,
    login,
    logout,

    // Fonctions profil
    updateUserProfile,
    
    // Fonctions publications
    addPublication,
    loadInitialPublications,
    fetchMorePublications,
    refreshPublications,
    deletePublication: async (publicationId) => {
      try {
        if (!user?.id) {
          throw new Error("Utilisateur non connecté");
        }

        console.log('🗑️ Suppression publication et données liées:', publicationId);
        
        // ✅ 1. Récupérer la publication depuis Firestore (pas le cache)
        const publicationRef = doc(db, COLLECTIONS.PUBLICATIONS, publicationId);
        const publicationDoc = await getDoc(publicationRef);
        
        if (!publicationDoc.exists()) {
          console.error('❌ Publication introuvable dans Firestore:', publicationId);
          // Nettoyer le cache local au cas où
          setPublications(prev => prev.filter(p => p.id !== publicationId));
          throw new Error("Publication introuvable");
        }
        
        const pubData = publicationDoc.data();
        console.log('📄 Publication trouvée dans Firestore:', { 
          id: publicationId, 
          userId: pubData.userId, 
          currentUserId: user.id,
          title: pubData.title 
        });
        
        // ✅ 2. Vérifier la propriété
        if (pubData.userId !== user.id) {
          console.error('❌ Propriétaire incorrect:', { 
            publicationUserId: pubData.userId, 
            currentUserId: user.id 
          });
          throw new Error("Vous n'êtes pas autorisé à supprimer cette publication");
        }
        
        let deletedConversations = 0;
        let deletedReviews = 0;
        let deletedMessages = 0;
        
        // ✅ 3. SUPPRIMER LA PUBLICATION DE FIRESTORE EN PREMIER
        try {
          await deleteDoc(publicationRef);
          console.log('✅ Publication supprimée de Firestore:', publicationId);
        } catch (pubError) {
          console.error('❌ Erreur suppression publication Firestore:', pubError);
          console.error('📋 Détails erreur:', {
            code: pubError.code,
            message: pubError.message,
            userId: user.id,
            publicationId
          });
          throw new Error(`Impossible de supprimer la publication: ${pubError.message}`);
        }
        
        // ✅ 4. Mettre à jour le cache LOCAL immédiatement
        setPublications(prev => {
          const updated = prev.filter(p => p.id !== publicationId);
          console.log(`🔄 Cache mis à jour: ${prev.length} → ${updated.length} publications`);
          return updated;
        });
        
        // ✅ 5. Nettoyer les données liées (conversations, messages, avis) - NON BLOQUANT
        try {
          // Chercher toutes les conversations liées à cette publication
          const conversationsQuery1 = query(
            collection(db, COLLECTIONS.CONVERSATIONS),
            where('serviceId', '==', publicationId)
          );
          
          const conversationsQuery2 = query(
            collection(db, COLLECTIONS.CONVERSATIONS),
            where('publicationId', '==', publicationId)
          );
          
          const [conversationsSnap1, conversationsSnap2] = await Promise.all([
            getDocs(conversationsQuery1),
            getDocs(conversationsQuery2)
          ]);
          
          const allConversationDocs = [...conversationsSnap1.docs, ...conversationsSnap2.docs];
          const conversationIds = [...new Set(allConversationDocs.map(doc => doc.id))]; // Dédupliquer
          
          console.log('🔍 Conversations trouvées:', conversationIds.length);
          
          // Supprimer tous les messages et conversations
          for (const convId of conversationIds) {
            try {
              // Supprimer les messages de cette conversation
              const messagesQuery = query(
                collection(db, COLLECTIONS.MESSAGES),
                where('conversationId', '==', convId)
              );
              const messagesSnapshot = await getDocs(messagesQuery);
              
              console.log(`🗑️ Suppression ${messagesSnapshot.docs.length} messages de la conversation ${convId}`);
              
              // Supprimer les messages un par un
              for (const messageDoc of messagesSnapshot.docs) {
                try {
                  await deleteDoc(doc(db, COLLECTIONS.MESSAGES, messageDoc.id));
                  deletedMessages++;
                } catch (msgError) {
                  console.warn(`⚠️ Erreur suppression message ${messageDoc.id}:`, msgError.message);
                }
              }
              
              // Supprimer la conversation
              await deleteDoc(doc(db, COLLECTIONS.CONVERSATIONS, convId));
              deletedConversations++;
              console.log(`✅ Conversation ${convId} supprimée`);
            } catch (convError) {
              console.warn(`⚠️ Erreur suppression conversation ${convId}:`, convError.message);
            }
          }
          
          // Mettre à jour le cache des conversations
          setConversations(prev => prev.filter(c => 
            c.serviceId !== publicationId && c.publicationId !== publicationId
          ));
          
          console.log(`✅ ${deletedConversations} conversations et ${deletedMessages} messages supprimés`);
          
        } catch (error) {
          console.warn('⚠️ Erreur lors de la suppression des conversations:', error.message);
        }
        
        try {
          // Supprimer tous les avis liés à cette publication
          const reviewsQuery = query(
            collection(db, 'reviews'),
            where('publicationId', '==', publicationId)
          );
          const reviewsSnapshot = await getDocs(reviewsQuery);
          
          console.log(`🗑️ Suppression ${reviewsSnapshot.docs.length} avis de la publication`);
          
          // Supprimer les avis un par un
          for (const reviewDoc of reviewsSnapshot.docs) {
            try {
              await deleteDoc(doc(db, 'reviews', reviewDoc.id));
              deletedReviews++;
            } catch (reviewError) {
              console.warn(`⚠️ Erreur suppression avis ${reviewDoc.id}:`, reviewError.message);
            }
          }
          
          console.log(`✅ ${deletedReviews} avis supprimés`);
          
        } catch (error) {
          console.warn('⚠️ Erreur lors de la suppression des avis:', error.message);
        }
        
        console.log('✅ Publication supprimée avec succès:', publicationId);
        console.log(`📊 Nettoyage: ${deletedConversations} conversations, ${deletedMessages} messages, ${deletedReviews} avis`);
        
        // ✅ 6. DÉCRÉMENTER LE COMPTEUR totalPublications dans le profil utilisateur
        try {
          const userRef = doc(db, COLLECTIONS.USERS, user.id);
          
          // ✅ Récupérer le compteur DEPUIS FIRESTORE (source de vérité)
          const userDoc = await getDoc(userRef);
          let currentTotal = 0;
          
          if (userDoc.exists()) {
            const firestoreData = userDoc.data();
            currentTotal = typeof firestoreData.totalPublications === 'number' 
              ? firestoreData.totalPublications 
              : 0;
          }
          
          console.log(`📊 Compteur actuel dans Firestore: ${currentTotal}`);
          
          const newTotal = Math.max(0, currentTotal - 1); // Ne jamais descendre en dessous de 0
          
          await updateDoc(userRef, {
            totalPublications: newTotal,
            updatedAt: new Date()
          });
          
          console.log(`📊 Compteur publications mis à jour: ${currentTotal} → ${newTotal}`);
          
          // Mettre à jour le state local de l'utilisateur
          setUser(prev => ({
            ...prev,
            totalPublications: newTotal
          }));
          
        } catch (counterError) {
          console.warn('⚠️ Erreur mise à jour compteur publications:', counterError.message);
          // Non bloquant, la publication est déjà supprimée
        }
        
        // ✅ 7. FORCER LE RECHARGEMENT COMPLET DES PUBLICATIONS depuis Firestore
        try {
          console.log('🔄 Rechargement publications après suppression...');
          await refreshPublications(true); // Force le vidage du cache et rechargement
        } catch (refreshError) {
          console.warn('⚠️ Erreur rechargement publications:', refreshError.message);
        }
        
        return { 
          success: true, 
          deletedConversations,
          deletedMessages,
          deletedReviews
        };
      } catch (error) {
        console.error('❌ Erreur suppression publication:', error);
        return { success: false, error: error.message };
      }
    },
    
    // Fonctions conversations
    createConversation,
    sendMessage,
    markAsRead,
    deleteConversation: async (conversationId) => {
      try {
        await deleteDoc(doc(db, COLLECTIONS.CONVERSATIONS, conversationId));
        return { success: true };
      } catch (error) {
        console.error('❌ Erreur suppression conversation:', error);
        return { success: false, error: error.message };
      }
    },
    
    // Fonction avis
    updateUserRating,
    
    // Fonction suppression de compte
    deleteUserAccount: async (password = null) => {
      try {
        if (!user || !auth.currentUser) {
          throw new Error("Utilisateur non connecté");
        }

        const userId = user.id;
        const firebaseUser = auth.currentUser;
        console.log("🗑️ Début suppression complète du compte:", userId);

        // Re-authentification OBLIGATOIRE pour Firebase
        if (!password || password.trim() === '') {
          throw new Error("Le mot de passe est requis pour supprimer votre compte. Cela permet de vérifier votre identité.");
        }
        
        console.log("🔐 Re-authentification en cours...");
        try {
          const { EmailAuthProvider, reauthenticateWithCredential } = require('firebase/auth');
          const credential = EmailAuthProvider.credential(firebaseUser.email, password.trim());
          await reauthenticateWithCredential(firebaseUser, credential);
          console.log("✅ Re-authentification réussie - Suppression autorisée");
        } catch (reauthError) {
          console.error("❌ Erreur ré-authentification:", reauthError);
          if (reauthError.code === 'auth/wrong-password' || reauthError.code === 'auth/invalid-credential') {
            throw new Error("Mot de passe incorrect. Vérifiez votre mot de passe et réessayez.");
          }
          throw reauthError;
        }

        // 1. Supprimer toutes les publications de l'utilisateur
        console.log("📄 Suppression des publications...");
        const userPublications = publications.filter(pub => pub.userId === userId);
        for (const pub of userPublications) {
          try {
            const deleteResult = await deletePublication(pub.id);
            if (deleteResult.success) {
              console.log("✅ Publication supprimée:", pub.id);
            }
          } catch (error) {
            console.warn("⚠️ Erreur suppression publication:", error);
          }
        }

        // 2. Supprimer toutes les conversations de l'utilisateur
        console.log("💬 Suppression des conversations...");
        const userConversations = conversations.filter(conv => 
          conv.participants && conv.participants.includes(userId)
        );
        for (const conv of userConversations) {
          try {
            const deleteResult = await deleteConversation(conv.id);
            if (deleteResult.success) {
              console.log("✅ Conversation supprimée:", conv.id);
            }
          } catch (error) {
            console.warn("⚠️ Erreur suppression conversation:", error);
          }
        }

        // 3. Supprimer tous les avis donnés par l'utilisateur
        console.log("⭐ Suppression des avis donnés...");
        try {
          const { query: firestoreQuery, where, getDocs, deleteDoc } = require('firebase/firestore');
          const givenReviewsQuery = firestoreQuery(
            collection(db, "reviews"),
            where("fromUserId", "==", userId)
          );
          const givenReviewsSnapshot = await getDocs(givenReviewsQuery);
          
          for (const reviewDoc of givenReviewsSnapshot.docs) {
            await deleteDoc(reviewDoc.ref);
          }
          console.log("✅ Avis donnés supprimés:", givenReviewsSnapshot.docs.length);
        } catch (error) {
          console.warn("⚠️ Erreur suppression avis donnés:", error);
        }

        // 4. Supprimer tous les avis reçus par l'utilisateur
        console.log("⭐ Suppression des avis reçus...");
        try {
          const { query: firestoreQuery, where, getDocs, deleteDoc } = require('firebase/firestore');
          const receivedReviewsQuery = firestoreQuery(
            collection(db, "reviews"),
            where("userId", "==", userId)
          );
          const receivedReviewsSnapshot = await getDocs(receivedReviewsQuery);
          
          for (const reviewDoc of receivedReviewsSnapshot.docs) {
            await deleteDoc(reviewDoc.ref);
          }
          console.log("✅ Avis reçus supprimés:", receivedReviewsSnapshot.docs.length);
        } catch (error) {
          console.warn("⚠️ Erreur suppression avis reçus:", error);
        }

        // 5. Supprimer le document utilisateur dans Firestore
        console.log("👤 Suppression du document utilisateur...");
        try {
          const { deleteDoc } = require('firebase/firestore');
          const userDocRef = doc(db, COLLECTIONS.USERS, userId);
          await deleteDoc(userDocRef);
          console.log("✅ Document utilisateur supprimé");
        } catch (error) {
          console.warn("⚠️ Erreur suppression document utilisateur:", error);
        }

        // 6. Supprimer le compte Firebase Auth (DOIT ÊTRE EN DERNIER - CRITIQUE)
        console.log("🔐 Suppression du compte Firebase Auth...");
        try {
          const { deleteUser } = require('firebase/auth');
          const currentAuthUser = auth.currentUser;
          
          if (currentAuthUser) {
            await deleteUser(currentAuthUser);
            console.log("✅ Compte Firebase Auth supprimé - Email libéré pour réutilisation");
          } else {
            console.warn("⚠️ Aucun utilisateur Auth trouvé pour suppression");
          }
        } catch (authDeleteError) {
          console.error("❌ ERREUR CRITIQUE: Impossible de supprimer le compte Firebase Auth:", authDeleteError);
          
          // Si la suppression Auth échoue, c'est critique car l'email restera bloqué
          if (authDeleteError.code === 'auth/requires-recent-login') {
            throw new Error("Vous devez vous reconnecter récemment pour supprimer votre compte. Veuillez vous déconnecter puis vous reconnecter avant de réessayer.");
          }
          throw authDeleteError;
        }

        // 7. Nettoyer les états locaux
        console.log("🧹 Nettoyage des états locaux...");
        await AsyncStorage.clear();
        
        setIsLoggedIn(false);
        setUser(null);
        setUserType("utilisateur");
        setPublications([]);
        setConversations([]);
        setUsersMap({});
        setCurrentPage(0);
        setSearchQuery("");
        setFilteredPublications([]);
        
        console.log("🎉 Suppression complète du compte terminée avec succès");
        return { success: true };

      } catch (error) {
        console.error("❌ Erreur suppression compte:", error);
        
        // Messages d'erreur spécifiques pour Firebase Auth
        let errorMessage = error.message;
        if (error.code === 'auth/requires-recent-login') {
          errorMessage = "Re-authentification requise. Veuillez vous reconnecter et réessayer.";
        } else if (error.code === 'auth/wrong-password') {
          errorMessage = "Mot de passe incorrect. Vérifiez votre mot de passe.";
        } else if (error.code === 'auth/invalid-credential') {
          errorMessage = "Identifiants invalides. Assurez-vous d'utiliser le bon mot de passe. Si vous avez créé votre compte avec un mot de passe iPhone, utilisez exactement le même.";
        } else if (error.code === 'auth/too-many-requests') {
          errorMessage = "Trop de tentatives échouées. Veuillez réessayer plus tard.";
        } else if (error.code === 'auth/network-request-failed') {
          errorMessage = "Erreur réseau. Vérifiez votre connexion internet.";
        }
        
        return { success: false, error: errorMessage };
      }
    },
    
    // Fonctions utilitaires
    db,
    auth,
    
    // Fonctions de nettoyage des données
    dataCleanerInstance,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}