import { db } from "../firebase";
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  deleteDoc, 
  doc, 
  Timestamp,
  writeBatch 
} from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * DataCleaner - Système de nettoyage automatique des données anciennes
 * Supprime automatiquement les publications, messages et conversations
 * après une période définie pour éviter la surcharge de l'application
 */
class DataCleaner {
  constructor() {
    // Durées de rétention par défaut (en jours)
    this.defaultRetentionPeriods = {
      publications: 30,      // Publications supprimées après 30 jours
      messages: 30,          // Messages supprimés après 30 jours  
      conversations: 30,     // Conversations inactives supprimées après 30 jours
      notifications: 14      // Notifications supprimées après 14 jours
    };

    // Clé pour stocker la dernière exécution du nettoyage
    this.LAST_CLEANUP_KEY = "@DataCleaner_lastCleanup";
    
    // Intervalle de nettoyage (exécute le nettoyage toutes les 24 heures)
    this.CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 heures en millisecondes
  }

  /**
   * Récupère les périodes de rétention configurées par l'utilisateur
   * Utilise les valeurs par défaut si aucune configuration n'existe
   */
  async getRetentionPeriods() {
    try {
      const stored = await AsyncStorage.getItem("@DataCleaner_retentionPeriods");
      if (stored) {
        const customPeriods = JSON.parse(stored);
        return { ...this.defaultRetentionPeriods, ...customPeriods };
      }
      return this.defaultRetentionPeriods;
    } catch (error) {
      console.warn("Erreur lecture périodes rétention:", error);
      return this.defaultRetentionPeriods;
    }
  }

  /**
   * Met à jour les périodes de rétention
   */
  async setRetentionPeriods(periods) {
    try {
      await AsyncStorage.setItem(
        "@DataCleaner_retentionPeriods", 
        JSON.stringify(periods)
      );
      return true;
    } catch (error) {
      console.error("Erreur sauvegarde périodes rétention:", error);
      return false;
    }
  }

  /**
   * Calcule la date limite pour la suppression
   */
  getExpirationDate(daysAgo) {
    const now = new Date();
    now.setDate(now.getDate() - daysAgo);
    return Timestamp.fromDate(now);
  }

  /**
   * Nettoie les publications anciennes (uniquement celles de l'utilisateur connecté)
   */
  async cleanupPublications(retentionDays, userId = null) {
    try {
      console.log(`🧹 Nettoyage publications > ${retentionDays} jours...`);
      
      if (!userId) {
        console.log("❌ Aucun utilisateur connecté pour le nettoyage");
        return { deleted: 0, errors: 0 };
      }
      
      const expirationDate = this.getExpirationDate(retentionDays);
      const publicationsRef = collection(db, "publications");
      
      // Query simple pour récupérer toutes les publications de l'utilisateur
      // Puis filtrer côté client pour éviter les index complexes
      const userPublicationsQuery = query(
        publicationsRef,
        where("userId", "==", userId)
      );

      let snapshot;
      try {
        snapshot = await getDocs(userPublicationsQuery);
      } catch (permissionError) {
        // Si erreur de permissions, probablement un nouvel utilisateur qui n'a pas encore de publications
        if (permissionError.code === 'permission-denied' || permissionError.message.includes('permissions')) {
          console.log("ℹ️ Pas de publications à nettoyer pour ce nouvel utilisateur");
          return { deleted: 0, errors: 0 };
        }
        throw permissionError;
      }
      
      // Filtrer côté client les publications expirées
      const expiredDocs = snapshot.docs.filter(doc => {
        const data = doc.data();
        const createdAt = data.createdAt || data.dateCreation;
        if (!createdAt) return false;
        
        const docDate = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
        return docDate < expirationDate.toDate();
      });
      
      if (expiredDocs.length === 0) {
        console.log("✅ Aucune publication expirée");
        return { deleted: 0, errors: 0 };
      }

      let deleteCount = 0;
      let errorCount = 0;

      // Traiter par lots de 500 (limite Firestore)
      const batches = [];
      let currentBatch = writeBatch(db);
      let operationCount = 0;

      expiredDocs.forEach((docSnapshot) => {
        if (operationCount >= 500) {
          batches.push(currentBatch);
          currentBatch = writeBatch(db);
          operationCount = 0;
        }

        currentBatch.delete(docSnapshot.ref);
        operationCount++;
        deleteCount++;
      });

      // Ajouter le dernier lot s'il n'est pas vide
      if (operationCount > 0) {
        batches.push(currentBatch);
      }

      // Exécuter tous les lots
      for (const batch of batches) {
        try {
          await batch.commit();
        } catch (error) {
          console.error("Erreur suppression lot publications:", error);
          errorCount++;
        }
      }

      console.log(`✅ Publications nettoyées: ${deleteCount} supprimées, ${errorCount} erreurs`);
      return { deleted: deleteCount, errors: errorCount };

    } catch (error) {
      console.error("Erreur nettoyage publications:", error);
      return { deleted: 0, errors: 1 };
    }
  }

  /**
   * Nettoie les messages anciens (uniquement ceux envoyés par l'utilisateur connecté)
   */
  async cleanupMessages(retentionDays, userId = null) {
    try {
      console.log(`🧹 Nettoyage messages > ${retentionDays} jours...`);
      
      if (!userId) {
        console.log("❌ Aucun utilisateur connecté pour le nettoyage");
        return { deleted: 0, errors: 0 };
      }
      
      const expirationDate = this.getExpirationDate(retentionDays);
      const messagesRef = collection(db, "messages");
      
      // Query simple pour récupérer tous les messages de l'utilisateur
      const userMessagesQuery = query(
        messagesRef,
        where("senderId", "==", userId)
      );

      let snapshot;
      try {
        snapshot = await getDocs(userMessagesQuery);
      } catch (permissionError) {
        // Si erreur de permissions, probablement un nouvel utilisateur qui n'a pas encore de messages
        if (permissionError.code === 'permission-denied' || permissionError.message.includes('permissions')) {
          console.log("ℹ️ Pas de messages à nettoyer pour ce nouvel utilisateur");
          return { deleted: 0, errors: 0 };
        }
        throw permissionError;
      }
      
      // Filtrer côté client les messages expirés
      const expiredDocs = snapshot.docs.filter(doc => {
        const data = doc.data();
        const timestamp = data.timestamp || data.createdAt;
        if (!timestamp) return false;
        
        const docDate = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return docDate < expirationDate.toDate();
      });
      
      if (expiredDocs.length === 0) {
        console.log("✅ Aucun message expiré");
        return { deleted: 0, errors: 0 };
      }

      const batches = [];
      let currentBatch = writeBatch(db);
      let operationCount = 0;
      let deleteCount = 0;
      let errorCount = 0;

      expiredDocs.forEach((docSnapshot) => {
        if (operationCount >= 500) {
          batches.push(currentBatch);
          currentBatch = writeBatch(db);
          operationCount = 0;
        }

        currentBatch.delete(docSnapshot.ref);
        operationCount++;
        deleteCount++;
      });

      if (operationCount > 0) {
        batches.push(currentBatch);
      }

      for (const batch of batches) {
        try {
          await batch.commit();
        } catch (error) {
          console.error("Erreur suppression lot messages:", error);
          errorCount++;
        }
      }

      console.log(`✅ Messages nettoyés: ${deleteCount} supprimés, ${errorCount} erreurs`);
      return { deleted: deleteCount, errors: errorCount };

    } catch (error) {
      console.error("Erreur nettoyage messages:", error);
      return { deleted: 0, errors: 1 };
    }
  }

  /**
   * Nettoie les conversations inactives (uniquement celles où l'utilisateur connecté participe)
   */
  async cleanupConversations(retentionDays, userId = null) {
    try {
      console.log(`🧹 Nettoyage conversations inactives > ${retentionDays} jours...`);
      
      if (!userId) {
        console.log("❌ Aucun utilisateur connecté pour le nettoyage");
        return { deleted: 0, errors: 0 };
      }
      
      const expirationDate = this.getExpirationDate(retentionDays);
      const conversationsRef = collection(db, "conversations");
      
      // Query simple pour récupérer les conversations où l'utilisateur participe
      const userConversationsQuery = query(
        conversationsRef,
        where("participants", "array-contains", userId)
      );

      let snapshot;
      try {
        snapshot = await getDocs(userConversationsQuery);
      } catch (permissionError) {
        // Si erreur de permissions, probablement un nouvel utilisateur qui n'a pas encore de conversations
        if (permissionError.code === 'permission-denied' || permissionError.message.includes('permissions')) {
          console.log("ℹ️ Pas de conversations à nettoyer pour ce nouvel utilisateur");
          return { deleted: 0, errors: 0 };
        }
        throw permissionError;
      }
      
      // Filtrer côté client les conversations expirées
      const expiredDocs = snapshot.docs.filter(doc => {
        const data = doc.data();
        const lastActivity = data.lastActivity || data.updatedAt || data.createdAt;
        if (!lastActivity) return false;
        
        const docDate = lastActivity.toDate ? lastActivity.toDate() : new Date(lastActivity);
        return docDate < expirationDate.toDate();
      });
      
      if (expiredDocs.length === 0) {
        console.log("✅ Aucune conversation expirée");
        return { deleted: 0, errors: 0 };
      }

      let deleteCount = 0;
      let errorCount = 0;

      // Traiter les conversations expirées une par une pour nettoyer aussi leurs messages
      for (const docSnapshot of expiredDocs) {
        try {
          const conversationId = docSnapshot.id;
          
          // Supprimer tous les messages de cette conversation
          const messagesRef = collection(db, "messages");
          const conversationMessagesQuery = query(
            messagesRef,
            where("conversationId", "==", conversationId)
          );
          
          const messagesSnapshot = await getDocs(conversationMessagesQuery);
          const batch = writeBatch(db);
          
          messagesSnapshot.docs.forEach((messageDoc) => {
            batch.delete(messageDoc.ref);
          });
          
          // Supprimer la conversation elle-même
          batch.delete(docSnapshot.ref);
          
          await batch.commit();
          deleteCount++;
          
        } catch (error) {
          console.error(`Erreur suppression conversation ${docSnapshot.id}:`, error);
          errorCount++;
        }
      }

      console.log(`✅ Conversations nettoyées: ${deleteCount} supprimées, ${errorCount} erreurs`);
      return { deleted: deleteCount, errors: errorCount };

    } catch (error) {
      console.error("Erreur nettoyage conversations:", error);
      return { deleted: 0, errors: 1 };
    }
  }

  /**
   * Nettoie les notifications anciennes (uniquement celles de l'utilisateur connecté)
   */
  async cleanupNotifications(retentionDays, userId = null) {
    try {
      console.log(`🧹 Nettoyage notifications > ${retentionDays} jours...`);
      
      if (!userId) {
        console.log("❌ Aucun utilisateur connecté pour le nettoyage");
        return { deleted: 0, errors: 0 };
      }
      
      const expirationDate = this.getExpirationDate(retentionDays);
      const notificationsRef = collection(db, "notifications");
      
      // Query simple pour récupérer toutes les notifications de l'utilisateur
      const userNotificationsQuery = query(
        notificationsRef,
        where("userId", "==", userId)
      );

      let snapshot;
      try {
        snapshot = await getDocs(userNotificationsQuery);
      } catch (permissionError) {
        // Si erreur de permissions, probablement un nouvel utilisateur qui n'a pas encore de notifications
        if (permissionError.code === 'permission-denied' || permissionError.message.includes('permissions')) {
          console.log("ℹ️ Pas de notifications à nettoyer pour ce nouvel utilisateur");
          return { deleted: 0, errors: 0 };
        }
        throw permissionError;
      }
      
      // Filtrer côté client les notifications expirées
      const expiredDocs = snapshot.docs.filter(doc => {
        const data = doc.data();
        const createdAt = data.createdAt || data.timestamp;
        if (!createdAt) return false;
        
        const docDate = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
        return docDate < expirationDate.toDate();
      });
      
      if (expiredDocs.length === 0) {
        console.log("✅ Aucune notification expirée");
        return { deleted: 0, errors: 0 };
      }

      const batches = [];
      let currentBatch = writeBatch(db);
      let operationCount = 0;
      let deleteCount = 0;
      let errorCount = 0;

      expiredDocs.forEach((docSnapshot) => {
        if (operationCount >= 500) {
          batches.push(currentBatch);
          currentBatch = writeBatch(db);
          operationCount = 0;
        }

        currentBatch.delete(docSnapshot.ref);
        operationCount++;
        deleteCount++;
      });

      if (operationCount > 0) {
        batches.push(currentBatch);
      }

      for (const batch of batches) {
        try {
          await batch.commit();
        } catch (error) {
          console.error("Erreur suppression lot notifications:", error);
          errorCount++;
        }
      }

      console.log(`✅ Notifications nettoyées: ${deleteCount} supprimées, ${errorCount} erreurs`);
      return { deleted: deleteCount, errors: errorCount };

    } catch (error) {
      console.error("Erreur nettoyage notifications:", error);
      return { deleted: 0, errors: 1 };
    }
  }

  /**
   * Exécute le nettoyage complet de toutes les données de l'utilisateur connecté
   */
  async performFullCleanup(userId = null) {
    try {
      console.log("🚀 Démarrage du nettoyage automatique des données...");
      
      if (!userId) {
        console.log("❌ Aucun utilisateur connecté - abandon du nettoyage");
        return null;
      }
      
      const retentionPeriods = await this.getRetentionPeriods();
      const results = {
        publications: { deleted: 0, errors: 0 },
        messages: { deleted: 0, errors: 0 },
        conversations: { deleted: 0, errors: 0 },
        notifications: { deleted: 0, errors: 0 },
        startTime: new Date(),
        endTime: null
      };

      console.log(`👤 Nettoyage sécurisé pour l'utilisateur: ${userId}`);
      console.log("🔒 Requêtes optimisées pour éviter les index complexes Firebase");

      // Nettoyage des publications de l'utilisateur
      results.publications = await this.cleanupPublications(retentionPeriods.publications, userId);
      
      // Nettoyage des messages envoyés par l'utilisateur
      results.messages = await this.cleanupMessages(retentionPeriods.messages, userId);
      
      // Nettoyage des conversations où l'utilisateur participe
      results.conversations = await this.cleanupConversations(retentionPeriods.conversations, userId);
      
      // Nettoyage des notifications de l'utilisateur
      results.notifications = await this.cleanupNotifications(retentionPeriods.notifications, userId);

      results.endTime = new Date();
      
      // Sauvegarder la date du dernier nettoyage
      await AsyncStorage.setItem(
        this.LAST_CLEANUP_KEY, 
        new Date().toISOString()
      );

      const totalDeleted = 
        results.publications.deleted + 
        results.messages.deleted + 
        results.conversations.deleted +
        results.notifications.deleted;

      const totalErrors = 
        results.publications.errors + 
        results.messages.errors + 
        results.conversations.errors +
        results.notifications.errors;

      console.log(`✅ Nettoyage terminé: ${totalDeleted} éléments supprimés, ${totalErrors} erreurs`);
      
      return results;

    } catch (error) {
      console.error("Erreur nettoyage complet:", error);
      return null;
    }
  }

  /**
   * Vérifie s'il est temps d'exécuter le nettoyage
   */
  async shouldRunCleanup() {
    try {
      const lastCleanup = await AsyncStorage.getItem(this.LAST_CLEANUP_KEY);
      
      if (!lastCleanup) {
        return true; // Premier nettoyage
      }

      const lastCleanupDate = new Date(lastCleanup);
      const now = new Date();
      const timeDiff = now.getTime() - lastCleanupDate.getTime();

      return timeDiff >= this.CLEANUP_INTERVAL;
      
    } catch (error) {
      console.error("Erreur vérification nettoyage:", error);
      return false;
    }
  }

  /**
   * Démarre le nettoyage automatique si nécessaire
   */
  async startAutoCleanup(userId = null) {
    try {
      const shouldRun = await this.shouldRunCleanup();
      
      if (shouldRun) {
        console.log("⏰ Exécution du nettoyage automatique programmé");
        return await this.performFullCleanup(userId);
      } else {
        console.log("⏰ Nettoyage automatique pas encore nécessaire");
        return null;
      }
    } catch (error) {
      console.error("Erreur démarrage nettoyage automatique:", error);
      return null;
    }
  }

  /**
   * Force l'exécution du nettoyage (pour les tests ou nettoyage manuel)
   */
  async forceCleanup(userId = null) {
    console.log("🔧 Nettoyage manuel forcé");
    return await this.performFullCleanup(userId);
  }

  /**
   * Récupère les statistiques du dernier nettoyage
   */
  async getLastCleanupStats() {
    try {
      const lastCleanup = await AsyncStorage.getItem(this.LAST_CLEANUP_KEY);
      const retentionPeriods = await this.getRetentionPeriods();
      
      return {
        lastCleanupDate: lastCleanup ? new Date(lastCleanup) : null,
        nextCleanupDue: lastCleanup ? 
          new Date(new Date(lastCleanup).getTime() + this.CLEANUP_INTERVAL) : 
          new Date(),
        retentionPeriods
      };
    } catch (error) {
      console.error("Erreur récupération stats nettoyage:", error);
      return null;
    }
  }
}

// Instance singleton
const dataCleanerInstance = new DataCleaner();

export default dataCleanerInstance;