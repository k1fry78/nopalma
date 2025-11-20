// Utilitaires de sécurisation pour éviter les erreurs d'accès aux propriétés

/**
 * Accès sécurisé aux propriétés d'un objet
 * @param {Object} obj - L'objet à examiner
 * @param {string} path - Le chemin vers la propriété (ex: 'user.profile.name')
 * @param {any} defaultValue - Valeur par défaut si la propriété n'existe pas
 * @returns {any} La valeur trouvée ou la valeur par défaut
 */
export const safeGet = (obj, path, defaultValue = null) => {
  try {
    if (!obj || typeof obj !== 'object') return defaultValue;
    
    if (typeof path === 'string' && path.includes('.')) {
      const keys = path.split('.');
      let current = obj;
      
      for (const key of keys) {
        if (!current || typeof current !== 'object' || !(key in current)) {
          return defaultValue;
        }
        current = current[key];
      }
      
      return current !== undefined && current !== null ? current : defaultValue;
    }
    
    // Accès direct pour les propriétés simples
    return obj[path] !== undefined && obj[path] !== null ? obj[path] : defaultValue;
  } catch (error) {
    console.warn(`Erreur d'accès sécurisé à ${path}:`, error);
    return defaultValue;
  }
};

/**
 * Conversion sécurisée en string
 * @param {any} value - La valeur à convertir
 * @param {string} fallback - Valeur de retour si la conversion échoue
 * @returns {string} La valeur convertie en string
 */
export const safeString = (value, fallback = 'Non spécifié') => {
  try {
    if (value === null || value === undefined) return fallback;
    return String(value);
  } catch {
    return fallback;
  }
};

/**
 * Conversion sécurisée en nombre
 * @param {any} value - La valeur à convertir
 * @param {number} fallback - Valeur de retour si la conversion échoue
 * @returns {number} La valeur convertie en nombre
 */
export const safeNumber = (value, fallback = 0) => {
  try {
    if (value === null || value === undefined) return fallback;
    const num = Number(value);
    return isNaN(num) ? fallback : num;
  } catch {
    return fallback;
  }
};

/**
 * Vérification sécurisée si un objet est un array
 * @param {any} value - La valeur à vérifier
 * @returns {boolean} True si c'est un array
 */
export const safeArray = (value) => {
  return Array.isArray(value) ? value : [];
};

/**
 * Création d'un proxy sécurisé pour un objet
 * @param {Object} obj - L'objet à sécuriser
 * @param {any} defaultValue - Valeur par défaut pour les propriétés inexistantes
 * @returns {Proxy} L'objet sécurisé
 */
export const createSafeObject = (obj, defaultValue = null) => {
  if (!obj || typeof obj !== 'object') {
    return new Proxy({}, {
      get() { return defaultValue; }
    });
  }
  
  return new Proxy(obj, {
    get(target, prop) {
      if (prop in target) {
        return target[prop];
      }
      
      // Log l'accès à une propriété inexistante en mode dev
      if (__DEV__) {
        console.warn(`Accès à une propriété inexistante: ${String(prop)}`);
      }
      
      return defaultValue;
    }
  });
};

/**
 * Extraction sécurisée des initiales d'un nom
 * @param {string} name - Le nom complet
 * @returns {string} Les initiales (2 caractères max)
 */
export const getInitials = (name) => {
  try {
    if (!name || typeof name !== 'string') return 'U';
    
    return name
      .trim()
      .split(' ')
      .map(word => word[0] || '')
      .join('')
      .toUpperCase()
      .substring(0, 2) || 'U';
  } catch {
    return 'U';
  }
};

/**
 * Formatage sécurisé d'une date
 * @param {any} date - La date à formater
 * @param {string} fallback - Valeur de retour si le formatage échoue
 * @returns {string} La date formatée
 */
export const safeDate = (date, fallback = 'Date inconnue') => {
  try {
    if (!date) return fallback;
    
    const dateObj = date instanceof Date ? date : new Date(date);
    
    if (isNaN(dateObj.getTime())) return fallback;
    
    return dateObj.toLocaleDateString('fr-FR');
  } catch {
    return fallback;
  }
};

/**
 * Nettoyage récursif d'un objet pour enlever les propriétés undefined/null
 * @param {any} obj - L'objet à nettoyer
 * @returns {any} L'objet nettoyé
 */
export const cleanObject = (obj) => {
  try {
    if (obj === null || obj === undefined) return null;
    
    if (typeof obj !== 'object') return obj;
    
    if (Array.isArray(obj)) {
      return obj.map(cleanObject).filter(item => item !== null && item !== undefined);
    }
    
    const cleaned = {};
    for (const [key, value] of Object.entries(obj)) {
      const cleanedValue = cleanObject(value);
      if (cleanedValue !== null && cleanedValue !== undefined) {
        cleaned[key] = cleanedValue;
      }
    }
    
    return cleaned;
  } catch {
    return obj;
  }
};

export default {
  safeGet,
  safeString,
  safeNumber,
  safeArray,
  createSafeObject,
  getInitials,
  safeDate,
  cleanObject,
};