import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, enableIndexedDbPersistence, persistentLocalCache, initializeFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence, connectAuthEmulator } from 'firebase/auth';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// 🔥 CONFIGURATION FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyDC3zR_gQMT9GvCz6EvDlsX_Tl7wycbiDo",
  authDomain: "solidarite-locale-dakar.firebaseapp.com",
  projectId: "solidarite-locale-dakar", 
  storageBucket: "solidarite-locale-dakar.appspot.com",
  messagingSenderId: "543147959391",
  appId: "1:543147959391:web:b2219a60e264e1a85127ea"
};

// ...

// ✅ INITIALISER FIREBASE APP
const app = initializeApp(firebaseConfig);

// ✅ INITIALISER AUTH AVEC PERSISTANCE ASYNCSTORAGE
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});
// ...

// ✅ INITIALISER FIRESTORE avec Offline Persistence pour réduire reads de 50%
const db = getFirestore(app);

// Activer cache offline (Web uniquement, React Native a déjà le cache par défaut)
if (Platform.OS === 'web') {
  enableIndexedDbPersistence(db)
    .then(() => {
      console.log('✅ Firestore offline persistence activée');
    })
    .catch((err) => {
      if (err.code === 'failed-precondition') {
        console.warn('⚠️ Offline persistence: Plusieurs onglets ouverts');
      } else if (err.code === 'unimplemented') {
        console.warn('⚠️ Browser ne supporte pas offline persistence');
      }
    });
}
// ...

// ✅ INITIALISER STORAGE
const storage = getStorage(app);
// ...

// ✅ COLLECTIONS FIREBASE
export const COLLECTIONS = {
  USERS: 'users',
  PUBLICATIONS: 'publications',
  SERVICES: 'services',
  PROPOSITIONS: 'propositions',
  CONVERSATIONS: 'conversations',
  MESSAGES: 'messages',
  REVIEWS: 'reviews'
};

// ✅ FONCTIONS UTILITAIRES COMPLÈTES ET SÉCURISÉES
export const FirebaseUtils = {
  // ✅ FONCTION SAFEGET ULTRA ROBUSTE
  safeGet: (obj, path, defaultValue = null) => {
    if (!obj || typeof obj !== 'object') {
      return defaultValue;
    }
    
    try {
      const keys = typeof path === 'string' ? path.split('.') : [path];
      let current = obj;
      
      for (const key of keys) {
        if (current === null || current === undefined || typeof current !== 'object') {
          return defaultValue;
        }
        current = current[key];
      }
      
      return current !== undefined ? current : defaultValue;
    } catch (error) {
      // ...
      return defaultValue;
    }
  },

  // ✅ NETTOYER LES DONNÉES FIRESTORE
  sanitizeFirestoreData: (data) => {
    if (!data || typeof data !== 'object') {
      return {};
    }

    const sanitized = {};
    Object.keys(data).forEach(key => {
      const value = data[key];
      
      if (value !== undefined && typeof value !== 'function') {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          sanitized[key] = FirebaseUtils.sanitizeFirestoreData(value);
        } else {
          sanitized[key] = value;
        }
      }
    });
    
    return sanitized;
  },

  // ✅ CRÉER UNE STRUCTURE UTILISATEUR COMPLÈTE ET SÉCURISÉE
  createSafeUserData: (baseData = {}) => {
    try {
      const sanitizedData = FirebaseUtils.sanitizeFirestoreData(baseData);
      const defaultUserData = {
        id: sanitizedData.id || '',
        email: sanitizedData.email || '',
        passwordHash: sanitizedData.passwordHash || '',
        phone: sanitizedData.phone || '',
        reviews: Array.isArray(sanitizedData.reviews) ? sanitizedData.reviews : [], // [{ reviewerId, rating, comment, date }]
        averageRating: Number(sanitizedData.averageRating) || 0,
        avatar: sanitizedData.avatar || 'U',
        createdAt: sanitizedData.createdAt || new Date(),
      };
      return defaultUserData;
    } catch (error) {
      // ...
      return {
        id: '',
        email: '',
        passwordHash: '',
        phone: '',
        reviews: [],
        averageRating: 0,
        avatar: 'U',
        createdAt: new Date(),
      };
    }
  },


  // ✅ CRÉER UNE STRUCTURE PUBLICATION SÉCURISÉE
  createSafePublicationData: (publicationData = {}) => {
    try {
      const sanitizedData = FirebaseUtils.sanitizeFirestoreData(publicationData);
      const defaultPublicationData = {
        id: sanitizedData.id || '',
        userId: sanitizedData.userId || '',
        title: sanitizedData.title || '',
        category: sanitizedData.category || '',
        location: sanitizedData.location || '',
        price: sanitizedData.price || 'À négocier',
        description: sanitizedData.description || '',
        createdAt: sanitizedData.createdAt || new Date(),
      };
      return defaultPublicationData;
    } catch (error) {
      // ...
      return {
        id: '',
        userId: '',
        title: '',
        category: '',
        location: '',
        price: 'À négocier',
        description: '',
        createdAt: new Date(),
      };
    }
  },

  // ✅ AUTRES UTILITAIRES
  isConnected: () => !!(app && db && auth),
  getCurrentUser: () => auth.currentUser,
  getServerTimestamp: () => new Date(),
  generateId: () => Date.now().toString() + Math.random().toString(36).substr(2, 9),
  getPlatform: () => Platform.OS,
  isMobile: () => Platform.OS === 'android' || Platform.OS === 'ios'
};

// ✅ VALIDATION DE LA CONFIGURATION
const validateConfig = () => {
  try {
    const requiredFields = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    const missingFields = requiredFields.filter(field => !firebaseConfig[field]);
    
    if (missingFields.length > 0) {
      // ...
      return false;
    }
    
    // ...
    // ...
    // ...
    return true;
  } catch (error) {
    // ...
    return false;
  }
};

// ✅ TEST DE CONNEXION
const testConnection = async () => {
  try {
    // ...
    // ...
    // ...
    // ...
    // ...
    // ...
    return true;
  } catch (error) {
    // ...
    return false;
  }
};

// ✅ VÉRIFICATIONS AU DÉMARRAGE
validateConfig();
testConnection();

// ...
// ...
// ...

// ✅ EXPORTS PRINCIPAUX
export { db, auth, storage, app };
export default app;