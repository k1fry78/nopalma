import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Switch,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Spacing, Typography } from "../constants/Theme";
import { useApp } from "../contexts/AppContextVille";

export default function DataCleanupSettingsScreen({ navigation }) {
  const { dataCleanerInstance, user } = useApp();
  const [retentionPeriods, setRetentionPeriods] = useState({
    publications: 30,
    messages: 30,
    conversations: 30,
    notifications: 14
  });
  const [autoCleanupEnabled, setAutoCleanupEnabled] = useState(true);
  const [lastCleanupStats, setLastCleanupStats] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Charger les paramètres existants au démarrage
  useEffect(() => {
    loadCurrentSettings();
  }, []);

  const loadCurrentSettings = async () => {
    try {
      setIsLoading(true);
      
      // Charger les périodes de rétention
      const periods = await dataCleanerInstance.getRetentionPeriods();
      setRetentionPeriods(periods);
      
      // Charger les statistiques du dernier nettoyage
      const stats = await dataCleanerInstance.getLastCleanupStats();
      setLastCleanupStats(stats);
      
    } catch (error) {
      console.error("Erreur chargement paramètres:", error);
      Alert.alert("Erreur", "Impossible de charger les paramètres");
    } finally {
      setIsLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setIsSaving(true);
      
      // Valider les valeurs
      const validatedPeriods = {
        publications: Math.max(1, Math.min(365, parseInt(retentionPeriods.publications) || 30)),
        messages: Math.max(1, Math.min(365, parseInt(retentionPeriods.messages) || 30)),
        conversations: Math.max(1, Math.min(365, parseInt(retentionPeriods.conversations) || 30)),
        notifications: Math.max(1, Math.min(365, parseInt(retentionPeriods.notifications) || 14))
      };
      
      const success = await dataCleanerInstance.setRetentionPeriods(validatedPeriods);
      
      if (success) {
        setRetentionPeriods(validatedPeriods);
        Alert.alert("Succès", "Paramètres sauvegardés avec succès");
      } else {
        Alert.alert("Erreur", "Impossible de sauvegarder les paramètres");
      }
      
    } catch (error) {
      console.error("Erreur sauvegarde paramètres:", error);
      Alert.alert("Erreur", "Erreur lors de la sauvegarde");
    } finally {
      setIsSaving(false);
    }
  };

  const performManualCleanup = async () => {
    Alert.alert(
      "Nettoyage manuel", 
      "Êtes-vous sûr de vouloir supprimer vos données anciennes selon les périodes configurées ?\n\nSeules vos propres données seront supprimées (publications, messages envoyés, conversations, notifications).",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Nettoyer",
          style: "destructive",
          onPress: async () => {
            try {
              setIsLoading(true);
              
              const result = await dataCleanerInstance.forceCleanup(user?.id);
              
              if (result) {
                const totalDeleted = 
                  result.publications.deleted + 
                  result.messages.deleted + 
                  result.conversations.deleted +
                  result.notifications.deleted;

                Alert.alert(
                  "Nettoyage terminé",
                  `${totalDeleted} éléments supprimés:\n` +
                  `• ${result.publications.deleted} publications\n` +
                  `• ${result.messages.deleted} messages\n` +
                  `• ${result.conversations.deleted} conversations\n` +
                  `• ${result.notifications.deleted} notifications`
                );
                
                // Recharger les stats
                await loadCurrentSettings();
              } else {
                Alert.alert("Erreur", "Le nettoyage a échoué");
              }
              
            } catch (error) {
              console.error("Erreur nettoyage manuel:", error);
              Alert.alert("Erreur", "Erreur lors du nettoyage");
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  const formatDate = (date) => {
    if (!date) return "Jamais";
    return new Date(date).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit", 
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const updateRetentionPeriod = (key, value) => {
    const numValue = parseInt(value) || 0;
    if (numValue >= 1 && numValue <= 365) {
      setRetentionPeriods(prev => ({
        ...prev,
        [key]: numValue
      }));
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.loadingText}>Chargement...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nettoyage automatique</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        
        {/* Section Activation */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Paramètres généraux</Text>
          
          <View style={styles.settingItem}>
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Nettoyage automatique</Text>
              <Text style={styles.settingDescription}>
                Supprime automatiquement les anciennes données
              </Text>
            </View>
            <Switch
              value={autoCleanupEnabled}
              onValueChange={setAutoCleanupEnabled}
              trackColor={{ false: Colors.border, true: Colors.primary }}
            />
          </View>
        </View>

        {/* Section Périodes de rétention */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Périodes de rétention (jours)</Text>
          <Text style={styles.sectionDescription}>
            Définissez après combien de jours supprimer chaque type de donnée
          </Text>

          {/* Publications */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Publications</Text>
            <TextInput
              style={styles.numberInput}
              value={retentionPeriods.publications.toString()}
              onChangeText={(value) => updateRetentionPeriod('publications', value)}
              keyboardType="number-pad"
              maxLength={3}
            />
            <Text style={styles.inputUnit}>jours</Text>
          </View>

          {/* Messages */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Messages</Text>
            <TextInput
              style={styles.numberInput}
              value={retentionPeriods.messages.toString()}
              onChangeText={(value) => updateRetentionPeriod('messages', value)}
              keyboardType="number-pad"
              maxLength={3}
            />
            <Text style={styles.inputUnit}>jours</Text>
          </View>

          {/* Conversations */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Conversations inactives</Text>
            <TextInput
              style={styles.numberInput}
              value={retentionPeriods.conversations.toString()}
              onChangeText={(value) => updateRetentionPeriod('conversations', value)}
              keyboardType="number-pad"
              maxLength={3}
            />
            <Text style={styles.inputUnit}>jours</Text>
          </View>

          {/* Notifications */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Notifications</Text>
            <TextInput
              style={styles.numberInput}
              value={retentionPeriods.notifications.toString()}
              onChangeText={(value) => updateRetentionPeriod('notifications', value)}
              keyboardType="number-pad"
              maxLength={3}
            />
            <Text style={styles.inputUnit}>jours</Text>
          </View>
        </View>

        {/* Section Statistiques */}
        {lastCleanupStats && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Dernière exécution</Text>
            
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Dernier nettoyage:</Text>
              <Text style={styles.statValue}>
                {formatDate(lastCleanupStats.lastCleanupDate)}
              </Text>
            </View>
            
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Prochain nettoyage prévu:</Text>
              <Text style={styles.statValue}>
                {formatDate(lastCleanupStats.nextCleanupDue)}
              </Text>
            </View>
          </View>
        )}

        {/* Section Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          
          {/* Bouton Sauvegarder */}
          <TouchableOpacity
            style={[styles.actionButton, styles.saveButton]}
            onPress={saveSettings}
            disabled={isSaving}
          >
            <Ionicons name="save-outline" size={20} color="#ffffff" />
            <Text style={styles.actionButtonText}>
              {isSaving ? "Sauvegarde..." : "Sauvegarder les paramètres"}
            </Text>
          </TouchableOpacity>

          {/* Bouton Nettoyage manuel */}
          <TouchableOpacity
            style={[styles.actionButton, styles.cleanupButton]}
            onPress={performManualCleanup}
            disabled={isLoading}
          >
            <Ionicons name="trash-outline" size={20} color="#ffffff" />
            <Text style={styles.actionButtonText}>
              {isLoading ? "Nettoyage..." : "Nettoyer maintenant"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Section Info */}
        <View style={styles.infoSection}>
          <Ionicons name="information-circle-outline" size={24} color={Colors.primary} />
          <Text style={styles.infoText}>
            Le nettoyage automatique s'exécute une fois par jour pour optimiser les performances de l'application. 
            Seules VOS PROPRES données anciennes sont supprimées (publications, messages envoyés, conversations où vous participez, notifications). 
            Les données supprimées ne peuvent pas être récupérées.
          </Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: 44,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    ...Typography.h3,
    color: "#ffffff",
    flex: 1,
    textAlign: "center",
    marginRight: 40,
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 8,
  },
  settingText: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "500",
    color: Colors.textPrimary,
    flex: 1,
  },
  numberInput: {
    width: 80,
    height: 40,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    color: Colors.textPrimary,
    backgroundColor: "#ffffff",
  },
  inputUnit: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginLeft: 8,
    width: 40,
  },
  statItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  statValue: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  saveButton: {
    backgroundColor: Colors.success,
  },
  cleanupButton: {
    backgroundColor: Colors.warning,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#ffffff",
  },
  infoSection: {
    flexDirection: "row",
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: "flex-start",
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
});