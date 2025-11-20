import React, { useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  Text,
  TouchableOpacity,
  StatusBar,
  Modal,
} from "react-native";
import { TextInput, Button } from "react-native-paper";
import { Colors, Spacing, Typography, CommonStyles } from "../constants/Theme";
import senegalCities from '../utils/senegalCities';

// Générer un mapping ville → coordonnées pour l'automatisation
const cityCoordinates = Object.fromEntries(senegalCities.map(city => [city.name.toLowerCase(), { latitude: city.latitude, longitude: city.longitude }]));

import AppIcon from "../components/AppIcon";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../contexts/AppContextVille";

const categories = [
  { name: "Ménage", icon: "home-outline" }, // Remplacé 'broom-outline' par 'home-outline'
  { name: "Cuisine", icon: "restaurant-outline" },
  { name: "Garde d'enfants", icon: "heart-outline" },
  { name: "Petits travaux", icon: "hammer-outline" },
  { name: "Transport", icon: "car-outline" },
  { name: "Autres", icon: "ellipsis-horizontal-outline" },
];

const types = [
  { key: "cherche", label: "Je cherche un travail" },
  { key: "propose", label: "Je propose un travail" },
];

export default function PublierScreen({ navigation }) {
  const { addPublication, user, refreshPublications } = useApp();
  const [type, setType] = useState("propose");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [negociable, setNegociable] = useState(false);
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  const resetForm = () => {
    setType("propose");
    setTitle("");
    setDescription("");
    setPrice("");
    setNegociable(false);
    setCategory("");
    setLocation("");
  };

  const validateForm = () => {
    if (!title.trim()) {
      Alert.alert("Erreur", "Le titre est obligatoire");
      return false;
    }
    if (!category) {
      Alert.alert("Erreur", "Veuillez sélectionner une catégorie");
      return false;
    }
    return true;
  };

  const handlePublish = async () => {
    if (!validateForm()) return;
    setIsLoading(true);
    try {
      // Ajout coordonnées GPS si ville connue
      let latitude = null;
      let longitude = null;
      const ville = location.trim();
      const villeKey = ville.toLowerCase();
      if (villeKey && cityCoordinates[villeKey]) {
        latitude = cityCoordinates[villeKey].latitude;
        longitude = cityCoordinates[villeKey].longitude;
      }
      const publicationData = {
        type, // "cherche" ou "propose"
        title: title.trim(),
        description: description.trim(),
        price: negociable ? "À négocier" : price.trim() || "À négocier",
        category,
        location: ville,
        // Ajout des coordonnées si reconnues (même si 0)
        ...(cityCoordinates[villeKey] ? { latitude, longitude } : {}),
      };
      const result = await addPublication(publicationData);
      if (refreshPublications) await refreshPublications(true);
      if (result?.success) {
        resetForm();
        Alert.alert(
          "Succès",
          `Publication ajoutée avec succès !`,
          [
            {
              text: "Voir mes publications",
              onPress: () => {
                navigation.navigate("Profil", { screen: "ListePublications" });
              },
            },
            {
              text: "Continuer",
              style: "default",
            },
          ]
        );
      } else {
        // Si l'erreur concerne la limite de publication, afficher le popup premium
        if (result?.error && result.error.includes('Limite atteinte')) {
          if (!user?.isPremium) {
            // Afficher le popup premium pour les utilisateurs gratuits
            setShowPremiumModal(true);
          } else {
            // Afficher le message standard pour les utilisateurs premium
            Alert.alert(
              "Limite atteinte",
              result.error,
              [
                {
                  text: "Voir mes publications",
                  onPress: () => navigation.navigate("Profil", { screen: "ListePublications" })
                },
                { text: "OK", style: "cancel" }
              ]
            );
          }
        } else {
          throw new Error(result?.error || "Erreur lors de la publication");
        }
      }
    } catch (error) {
      Alert.alert("Erreur", `Impossible de publier: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle}>Publier</Text>
          
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>
      </View>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
  keyboardVerticalOffset={0}
      >
        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {/* Section Type */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Type d'annonce</Text>
            <View style={styles.typeRow}>
              {types.map((t) => (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.typeButton, type === t.key && styles.typeButtonActive]}
                  onPress={() => setType(t.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.typeButtonText, type === t.key && styles.typeButtonTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Section Titre */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Titre de l'annonce</Text>
            <TextInput
              mode="outlined"
              label={<Text style={styles.inputLabel}>Titre de l'annonce</Text>}
              placeholder={type === "cherche" ? "Ex: Recherche emploi de nounou" : "Ex: Recherche personne pour ménage"}
              value={title}
              onChangeText={setTitle}
              style={styles.input}
              maxLength={50}
              autoComplete="off"
              autoCorrect={false}
              importantForAutofill="no"
              textContentType="none"
            />
            <Text style={styles.charCounter}>{title.length}/50 caractères</Text>
          </View>

          {/* Section Catégorie */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Catégorie</Text>
            <View style={styles.categoriesGrid}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.name}
                  style={[styles.categoryCard, category === cat.name && styles.categorySelected]}
                  onPress={() => setCategory(cat.name)}
                  activeOpacity={0.8}
                >
                  <Ionicons name={cat.icon} size={20} color={category === cat.name ? Colors.primary : Colors.textSecondary} />
                  <Text
                    style={[
                      styles.categoryText,
                      category === cat.name && styles.categoryTextSelected
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Section Localisation */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Localisation</Text>
            <TextInput
              mode="outlined"
              label={<Text style={styles.inputLabel}>Ville ou quartier</Text>}
              placeholder="Ex: Dakar, Pikine, Mermoz..."
              value={location}
              onChangeText={setLocation}
              style={styles.input}
              maxLength={50}
              autoComplete="off"
              autoCorrect={false}
              autoCapitalize="words"
              importantForAutofill="no"
              textContentType="none"
            />
            {location.length > 0 && (
              <View style={styles.suggestions}>
                {senegalCities
                  .filter(
                    (city) =>
                      city.name &&
                      city.name.toLowerCase().includes(location.toLowerCase()) &&
                      city.name.toLowerCase() !== location.toLowerCase()
                  )
                  .slice(0, 5)
                  .map((city, idx) => (
                    <TouchableOpacity
                      key={city.name + "-" + idx}
                      onPress={() => setLocation(city.name)}
                      style={styles.suggestionItem}
                    >
                      <Text style={styles.suggestionText}>{city.name}</Text>
                    </TouchableOpacity>
                  ))}
              </View>
            )}
          </View>

          {/* Section Prix */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Prix</Text>
            <View style={styles.priceContainer}>
              <TextInput
                mode="outlined"
                label={<Text style={styles.inputLabel}>Prix (ex: 2000 FCFA/heure)</Text>}
                placeholder="À négocier"
                value={negociable ? "À négocier" : price}
                onChangeText={setPrice}
                style={[styles.input, { flex: 1 }]}
                maxLength={30}
                editable={!negociable}
              />
              <TouchableOpacity
                style={[styles.negociableButton, negociable && styles.negociableButtonActive]}
                onPress={() => setNegociable((v) => !v)}
                activeOpacity={0.8}
              >
                <Ionicons name="swap-horizontal-outline" size={18} color={negociable ? "#ffffff" : Colors.textSecondary} />
                <Text style={[styles.negociableText, negociable && styles.negociableTextActive]}>
                  Négocier
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Section Description */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description (optionnel)</Text>
            <TextInput
              mode="outlined"
              label={<Text style={styles.inputLabel}>Description détaillée</Text>}
              placeholder="Décrivez votre annonce, expérience, disponibilités..."
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              style={[styles.input, styles.textArea]}
              maxLength={200}
              autoComplete="off"
              autoCorrect={false}
              importantForAutofill="no"
              textContentType="none"
            />
            <Text style={styles.charCounter}>{description.length}/200 caractères</Text>
          </View>

          {/* Bouton publier */}
          <TouchableOpacity
            onPress={handlePublish}
            disabled={isLoading}
            style={[styles.publishButton, isLoading && styles.publishButtonDisabled]}
            activeOpacity={0.8}
          >
            <Text style={styles.publishButtonText}>
              {isLoading ? `Publication en cours...` : `Publier l'annonce`}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal Premium */}
      <Modal
        visible={showPremiumModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPremiumModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="star" size={48} color={Colors.primary} style={{ marginBottom: 16 }} />
            <Text style={styles.modalTitle}>Passez Premium !</Text>
            <Text style={styles.modalText}>
              Vous avez atteint la limite de 2 publications gratuites.
            </Text>
            <Text style={styles.modalText}>
              Avec Premium, créez jusqu'à 5 publications et accédez à des fonctionnalités exclusives !
            </Text>
            <TouchableOpacity
              style={styles.premiumButton}
              onPress={() => {
                setShowPremiumModal(false);
                navigation.navigate('Profil');
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.premiumButtonText}>Devenir Premium</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.manageButton}
              onPress={() => {
                setShowPremiumModal(false);
                navigation.navigate("Profil", { screen: "ListePublications" });
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.manageButtonText}>Gérer mes publications</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowPremiumModal(false)} style={styles.closeModal}>
              <Text style={styles.closeModalText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingTop: StatusBar.currentHeight || 44,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    ...Typography.h3,
    color: "#ffffff",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 16,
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
  headerSubtitle: {
    fontSize: 14,
    color: Colors.textLight,
    marginTop: 2,
    marginLeft: 2,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  typeRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  typeButton: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: "center",
    borderWidth: 2,
    borderColor: Colors.border,
  },
  typeButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  typeButtonText: {
    color: Colors.textSecondary,
    fontWeight: "600",
    fontSize: 14,
    textAlign: "center",
  },
  typeButtonTextActive: {
    color: "#ffffff",
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: Spacing.xs,
    fontSize: 16,
  },
  charCounter: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: "right",
    marginBottom: Spacing.sm,
  },
  textArea: {
    minHeight: 100,
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  categoryCard: {
    flex: 1,
    minWidth: 100,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: Spacing.md,
    alignItems: "center",
    borderWidth: 2,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  categorySelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: "600",
    textAlign: "center",
    marginTop: Spacing.xs,
  },
  categoryTextSelected: {
    color: "#ffffff",
  },
  
  // Suggestions
  suggestions: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    marginTop: Spacing.xs,
    elevation: 2,
    maxHeight: 200,
  },
  suggestionItem: {
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  suggestionText: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  // Prix
  priceContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Spacing.sm,
  },
  negociableButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 16,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  negociableButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  negociableText: {
    color: Colors.textSecondary,
    fontWeight: "600",
    marginLeft: Spacing.xs,
    fontSize: 12,
  },
  negociableTextActive: {
    color: "#ffffff",
  },
  // Bouton publier
  publishButton: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.xl,
    elevation: 4,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  publishButtonDisabled: {
    backgroundColor: Colors.textSecondary,
    opacity: 0.6,
  },
  publishButtonText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "bold",
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  
  // Modal premium
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    maxWidth: '90%',
    width: 320,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.primary,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 12,
  },
  premiumButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    marginBottom: 12,
    width: '100%',
  },
  premiumButtonText: {
    ...Typography.button,
    color: '#ffffff',
    textAlign: 'center',
  },
  manageButton: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: Colors.primary,
    width: '100%',
  },
  manageButtonText: {
    ...Typography.button,
    color: Colors.primary,
    textAlign: 'center',
  },
  closeModal: {
    padding: 8,
  },
  closeModalText: {
    ...Typography.body2,
    color: Colors.textSecondary,
  },
});
