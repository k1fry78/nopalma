// PerformanceOptimizer.js - Système de cache avancé pour usage ville
// Compatible React Native + AsyncStorage pour persistence

import AsyncStorage from '@react-native-async-storage/async-storage';

// Configuration pour usage ville (Dakar)
const VILLE_CONFIG = {
  // Cache principal
  CACHE_EXPIRY: 10 * 60 * 1000, // 10 minutes
  MEMORY_CACHE_SIZE: 100, // 100 éléments en mémoire
  
  // Publications
  PUBLICATIONS_PER_PAGE: 15, // Optimisé pour ville
  MAX_CACHED_PUBLICATIONS: 200, // Cache 200 publications max
  PRELOAD_PAGES: 2, // Précharger 2 pages suivantes
  
  // Utilisateurs
  USERS_BATCH_SIZE: 15, // Plus grand batch pour ville
  MAX_CACHED_USERS: 300, // Cache 300 utilisateurs max
  
  // Performance
  BACKGROUND_CLEANUP_INTERVAL: 5 * 60 * 1000, // Nettoyage toutes les 5min
  MAX_STORAGE_SIZE: 50, // 50MB max en AsyncStorage
};

/**
 * Cache intelligent multi-niveaux pour usage ville
 */
class VilleCache {
  constructor(prefix = 'ville_cache') {
    this.prefix = prefix;
    this.memoryCache = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      writes: 0,
      cleanups: 0
    };
    
    // Démarrer le nettoyage automatique
    this.startBackgroundCleanup();
  }

  // Générer une clé unique
  _generateKey(type, id, params = {}) {
    const paramStr = Object.keys(params).length > 0 
      ? `_${JSON.stringify(params)}` 
      : '';
    return `${this.prefix}_${type}_${id}${paramStr}`;
  }

  // Vérifier si un cache est expiré
  _isExpired(cacheData) {
    if (!cacheData || !cacheData.timestamp) return true;
    return Date.now() - cacheData.timestamp > VILLE_CONFIG.CACHE_EXPIRY;
  }

  // GET avec multi-niveaux (Mémoire -> AsyncStorage)
  async get(type, id, params = {}) {
    const key = this._generateKey(type, id, params);
    
    try {
      // 1. Vérifier cache mémoire d'abord
      if (this.memoryCache.has(key)) {
        const memoryData = this.memoryCache.get(key);
        if (!this._isExpired(memoryData)) {
          this.stats.hits++;
          return memoryData.data;
        } else {
          this.memoryCache.delete(key);
        }
      }
      
      // 2. Vérifier AsyncStorage
      const asyncData = await AsyncStorage.getItem(key);
      if (asyncData) {
        const parsedData = JSON.parse(asyncData);
        if (!this._isExpired(parsedData)) {
          // Remettre en cache mémoire pour accès rapide
          this._setMemoryCache(key, parsedData);
          this.stats.hits++;
          return parsedData.data;
        } else {
          // Supprimer si expiré
          await AsyncStorage.removeItem(key);
        }
      }
      
      this.stats.misses++;
      return null;
      
    } catch (error) {
      console.warn('Erreur lecture cache:', error);
      this.stats.misses++;
      return null;
    }
  }

  // SET avec multi-niveaux
  async set(type, id, data, params = {}) {
    const key = this._generateKey(type, id, params);
    const cacheData = {
      data,
      timestamp: Date.now(),
      size: JSON.stringify(data).length
    };
    
    try {
      // 1. Stocker en mémoire
      this._setMemoryCache(key, cacheData);
      
      // 2. Stocker en AsyncStorage (avec limite de taille)
      if (cacheData.size < 100000) { // Limite 100KB par item
        await AsyncStorage.setItem(key, JSON.stringify(cacheData));
      }
      
      this.stats.writes++;
      
    } catch (error) {
      console.warn('Erreur écriture cache:', error);
    }
  }

  // Gérer le cache mémoire avec limite de taille
  _setMemoryCache(key, data) {
    // Supprimer les anciens si on dépasse la limite
    if (this.memoryCache.size >= VILLE_CONFIG.MEMORY_CACHE_SIZE) {
      const firstKey = this.memoryCache.keys().next().value;
      this.memoryCache.delete(firstKey);
    }
    
    this.memoryCache.set(key, data);
  }

  // Nettoyage automatique en arrière-plan
  startBackgroundCleanup() {
    setInterval(() => {
      this.cleanup();
    }, VILLE_CONFIG.BACKGROUND_CLEANUP_INTERVAL);
  }

  // Nettoyage manuel des caches expirés
  async cleanup() {
    try {
      // Nettoyer cache mémoire
      const memoryKeysToDelete = [];
      for (const [key, data] of this.memoryCache.entries()) {
        if (this._isExpired(data)) {
          memoryKeysToDelete.push(key);
        }
      }
      memoryKeysToDelete.forEach(key => this.memoryCache.delete(key));
      
      // Nettoyer AsyncStorage (plus complexe, on fait un sample)
      const allKeys = await AsyncStorage.getAllKeys();
      const ourKeys = allKeys.filter(key => key.startsWith(this.prefix));
      
      // Nettoyer par batch pour éviter de bloquer l'UI
      const batchSize = 10;
      for (let i = 0; i < ourKeys.length; i += batchSize) {
        const batch = ourKeys.slice(i, i + batchSize);
        const results = await AsyncStorage.multiGet(batch);
        
        const keysToDelete = [];
        for (const [key, value] of results) {
          if (value) {
            try {
              const data = JSON.parse(value);
              if (this._isExpired(data)) {
                keysToDelete.push(key);
              }
            } catch (e) {
              // Données corrompues, supprimer
              keysToDelete.push(key);
            }
          }
        }
        
        if (keysToDelete.length > 0) {
          await AsyncStorage.multiRemove(keysToDelete);
        }
      }
      
      this.stats.cleanups++;
      console.log(`🧹 Cache nettoyé: ${memoryKeysToDelete.length} mémoire, AsyncStorage vérifié`);
      
    } catch (error) {
      console.warn('Erreur nettoyage cache:', error);
    }
  }

  // Statistiques
  getStats() {
    return {
      ...this.stats,
      memorySize: this.memoryCache.size,
      hitRate: this.stats.hits > 0 ? Math.round((this.stats.hits / (this.stats.hits + this.stats.misses)) * 100) : 0
    };
  }

  // Vider complètement le cache
  async clear() {
    try {
      this.memoryCache.clear();
      
      const allKeys = await AsyncStorage.getAllKeys();
      const ourKeys = allKeys.filter(key => key.startsWith(this.prefix));
      await AsyncStorage.multiRemove(ourKeys);
      
      // Reset stats
      this.stats = { hits: 0, misses: 0, writes: 0, cleanups: 0 };
      
      console.log('🗑️ Cache complètement vidé');
    } catch (error) {
      console.warn('Erreur vidage cache:', error);
    }
  }
}

/**
 * Index de recherche optimisé pour ville
 */
class SearchIndex {
  constructor() {
    this.index = new Map();
    this.cache = new VilleCache('search_index');
  }

  // Construire l'index de recherche
  async buildIndex(publications) {
    try {
      console.log('🔍 Construction index de recherche...');
      
      const index = new Map();
      
      publications.forEach(pub => {
        if (!pub || !pub.id) return;
        
        // Extraire les mots-clés
        const keywords = this._extractKeywords(pub);
        
        keywords.forEach(keyword => {
          if (!index.has(keyword)) {
            index.set(keyword, new Set());
          }
          index.get(keyword).add(pub.id);
        });
      });
      
      // Convertir Sets en Arrays pour le stockage
      const indexData = {};
      for (const [keyword, pubIds] of index.entries()) {
        indexData[keyword] = Array.from(pubIds);
      }
      
      await this.cache.set('search', 'main_index', indexData);
      this.index = index;
      
      console.log(`✅ Index construit: ${index.size} mots-clés`);
      
    } catch (error) {
      console.warn('Erreur construction index:', error);
    }
  }

  // Extraire mots-clés d'une publication
  _extractKeywords(publication) {
    const keywords = new Set();
    
    // Titre
    if (publication.title) {
      publication.title.toLowerCase().split(/\s+/).forEach(word => {
        if (word.length > 2) keywords.add(word);
      });
    }
    
    // Catégorie
    if (publication.category) {
      keywords.add(publication.category.toLowerCase());
    }
    
    // Localisation
    if (publication.location) {
      keywords.add(publication.location.toLowerCase());
    }
    
    // Description (premiers mots seulement)
    if (publication.description) {
      const descWords = publication.description.toLowerCase().split(/\s+/).slice(0, 5);
      descWords.forEach(word => {
        if (word.length > 3) keywords.add(word);
      });
    }
    
    return Array.from(keywords);
  }

  // Recherche rapide
  async search(query, publications) {
    if (!query || query.length < 2) return publications;
    
    try {
      // Charger l'index depuis le cache si pas en mémoire
      if (this.index.size === 0) {
        const cachedIndex = await this.cache.get('search', 'main_index');
        if (cachedIndex) {
          this.index = new Map();
          for (const [keyword, pubIds] of Object.entries(cachedIndex)) {
            this.index.set(keyword, new Set(pubIds));
          }
        } else {
          // Pas d'index, recherche basique
          return this._basicSearch(query, publications);
        }
      }
      
      const searchTerms = query.toLowerCase().split(/\s+/).filter(term => term.length > 1);
      let matchingIds = new Set();
      
      // Recherche pour chaque terme
      searchTerms.forEach((term, index) => {
        const termMatches = new Set();
        
        // Recherche exacte
        if (this.index.has(term)) {
          this.index.get(term).forEach(id => termMatches.add(id));
        }
        
        // Recherche partielle (commence par)
        for (const [keyword, pubIds] of this.index.entries()) {
          if (keyword.startsWith(term)) {
            pubIds.forEach(id => termMatches.add(id));
          }
        }
        
        if (index === 0) {
          matchingIds = termMatches;
        } else {
          // Intersection pour AND logic
          matchingIds = new Set([...matchingIds].filter(id => termMatches.has(id)));
        }
      });
      
      // Retourner les publications correspondantes
      return publications.filter(pub => matchingIds.has(pub.id));
      
    } catch (error) {
      console.warn('Erreur recherche indexée:', error);
      return this._basicSearch(query, publications);
    }
  }

  // Recherche basique en fallback
  _basicSearch(query, publications) {
    const searchTerm = query.toLowerCase();
    return publications.filter(pub => 
      (pub.title && pub.title.toLowerCase().includes(searchTerm)) ||
      (pub.category && pub.category.toLowerCase().includes(searchTerm)) ||
      (pub.location && pub.location.toLowerCase().includes(searchTerm))
    );
  }
}

/**
 * Gestionnaire de performance global pour usage ville
 */
class VillePerformanceManager {
  constructor() {
    this.publicationsCache = new VilleCache('publications');
    this.usersCache = new VilleCache('users');
    this.searchIndex = new SearchIndex();
    
    this.stats = {
      totalRequests: 0,
      cacheHits: 0,
      avgResponseTime: 0,
      startTime: Date.now()
    };
    
    // Protection contre les appels multiples simultanés
    this.isCleaningUp = false;
    this.lastCleanupTime = 0;
    this.CLEANUP_DEBOUNCE = 2000; // 2 secondes minimum entre les nettoyages
  }

  // Publications optimisées pour ville
  async getPublications(page = 0, params = {}) {
    const startTime = Date.now();
    this.stats.totalRequests++;
    
    try {
      const cacheKey = `page_${page}`;
      
      // Vérifier cache
      let publications = await this.publicationsCache.get('publications', cacheKey, params);
      
      if (publications) {
        this.stats.cacheHits++;
        const responseTime = Date.now() - startTime;
        this._updateAvgResponseTime(responseTime);
        return { publications, fromCache: true, responseTime };
      }
      
      // Si pas en cache, retourner null pour que l'appelant fasse la requête Firebase
      return { publications: null, fromCache: false };
      
    } catch (error) {
      console.warn('Erreur getPublications:', error);
      return { publications: null, fromCache: false };
    }
  }

  // Mettre en cache des publications
  async cachePublications(publications, page = 0, params = {}) {
    try {
      const cacheKey = `page_${page}`;
      await this.publicationsCache.set('publications', cacheKey, publications, params);
      
      // Mettre à jour l'index de recherche si c'est la première page
      if (page === 0) {
        await this.searchIndex.buildIndex(publications);
      }
      
    } catch (error) {
      console.warn('Erreur cache publications:', error);
    }
  }

  // Utilisateurs optimisés
  async getUsers(userIds) {
    const startTime = Date.now();
    
    try {
      const cachedUsers = {};
      const missingIds = [];
      
      // Vérifier quels utilisateurs sont en cache
      for (const userId of userIds) {
        const user = await this.usersCache.get('user', userId);
        if (user) {
          cachedUsers[userId] = user;
          this.stats.cacheHits++;
        } else {
          missingIds.push(userId);
        }
      }
      
      const responseTime = Date.now() - startTime;
      this._updateAvgResponseTime(responseTime);
      
      return { cachedUsers, missingIds, responseTime };
      
    } catch (error) {
      console.warn('Erreur getUsers:', error);
      return { cachedUsers: {}, missingIds: userIds };
    }
  }

  // Mettre en cache des utilisateurs
  async cacheUsers(users) {
    try {
      const promises = Object.entries(users).map(([userId, userData]) => 
        this.usersCache.set('user', userId, userData)
      );
      await Promise.all(promises);
      
    } catch (error) {
      console.warn('Erreur cache utilisateurs:', error);
    }
  }

  // Recherche optimisée
  async search(query, publications) {
    const startTime = Date.now();
    
    try {
      const results = await this.searchIndex.search(query, publications);
      const responseTime = Date.now() - startTime;
      this._updateAvgResponseTime(responseTime);
      
      return { results, responseTime };
      
    } catch (error) {
      console.warn('Erreur recherche:', error);
      return { results: publications, responseTime: Date.now() - startTime };
    }
  }

  // Statistiques complètes
  getStats() {
    const pubStats = this.publicationsCache.getStats();
    const userStats = this.usersCache.getStats();
    
    return {
      global: {
        ...this.stats,
        uptime: Date.now() - this.stats.startTime,
        globalHitRate: this.stats.totalRequests > 0 ? 
          Math.round((this.stats.cacheHits / this.stats.totalRequests) * 100) : 0
      },
      publications: pubStats,
      users: userStats,
      search: {
        indexSize: this.searchIndex.index.size
      }
    };
  }

  // Nettoyage complet avec protection contre les appels multiples
  async cleanup() {
    const now = Date.now();
    
    // Éviter les nettoyages trop fréquents
    if (this.isCleaningUp || (now - this.lastCleanupTime) < this.CLEANUP_DEBOUNCE) {
      console.log('🕐 Nettoyage ignoré (trop récent ou en cours)');
      return;
    }
    
    this.isCleaningUp = true;
    this.lastCleanupTime = now;
    
    try {
      await Promise.all([
        this.publicationsCache.cleanup(),
        this.usersCache.cleanup(),
        this.searchIndex.cache.cleanup()
      ]);
    } finally {
      this.isCleaningUp = false;
    }
  }

  // Mise à jour temps de réponse moyen
  _updateAvgResponseTime(responseTime) {
    if (this.stats.avgResponseTime === 0) {
      this.stats.avgResponseTime = responseTime;
    } else {
      this.stats.avgResponseTime = (this.stats.avgResponseTime + responseTime) / 2;
    }
  }
}

// Export singleton
export const villePerformanceManager = new VillePerformanceManager();
export { VilleCache, SearchIndex, VILLE_CONFIG };