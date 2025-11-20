/**
 * Logger.js - Système de logging production-safe
 * Tous les logs sont désactivés en production (release build)
 */

const IS_DEV = __DEV__;

class Logger {
  static log(...args) {
    if (IS_DEV) {
      console.log('[LOG]', ...args);
    }
  }

  static warn(...args) {
    if (IS_DEV) {
      console.warn('[WARN]', ...args);
    }
  }

  static error(...args) {
    // Toujours logger les erreurs, même en production (pour crash reporting)
    console.error('[ERROR]', ...args);
  }

  static debug(...args) {
    if (IS_DEV) {
      console.log('[DEBUG]', ...args);
    }
  }

  static info(...args) {
    if (IS_DEV) {
      console.info('[INFO]', ...args);
    }
  }

  static table(data) {
    if (IS_DEV && console.table) {
      console.table(data);
    }
  }

  static group(label) {
    if (IS_DEV && console.group) {
      console.group(label);
    }
  }

  static groupEnd() {
    if (IS_DEV && console.groupEnd) {
      console.groupEnd();
    }
  }

  static time(label) {
    if (IS_DEV && console.time) {
      console.time(label);
    }
  }

  static timeEnd(label) {
    if (IS_DEV && console.timeEnd) {
      console.timeEnd(label);
    }
  }

  // Méthode spécifique pour Firebase operations
  static firebase(operation, ...args) {
    if (IS_DEV) {
      console.log(`[🔥 Firebase] ${operation}:`, ...args);
    }
  }

  // Méthode pour cache operations
  static cache(operation, ...args) {
    if (IS_DEV) {
      console.log(`[💾 Cache] ${operation}:`, ...args);
    }
  }

  // Méthode pour navigation
  static navigation(screen, ...args) {
    if (IS_DEV) {
      console.log(`[📱 Nav] → ${screen}:`, ...args);
    }
  }
}

export default Logger;
