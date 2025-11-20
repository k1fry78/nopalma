import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  TextInput,
  Dimensions,
  Platform,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../contexts/AppContextVille";
import Theme, {
  Colors,
  Spacing,
  Typography,
  CommonStyles,
  CategoryColors,
} from "../constants/Theme";
import senegalCities from "../utils/senegalCities";
import Slider from '@react-native-community/slider';
import AppIcon from "../components/AppIcon";

const { width } = Dimensions.get("window");

// Fonction pour obtenir l'icône de chaque catégorie
const getCategoryIcon = (category) => {
  const icons = {
    "Tous": "grid", // Icône pour toutes les catégories
    "Ménage": "home",
    "Cuisine": "restaurant",
    "Garde d'enfants": "heart", // Correction pour correspondre
    "Petits travaux": "hammer",
    "Transport": "car",
    "Autres": "ellipsis-horizontal" // Correction pour correspondre
  };
  return icons[category] || "ellipsis-horizontal";
};


export default function RechercheScreen({ navigation }) {
  const { publications, usersMap, userData, refreshPublications } = useApp();
  const [selectedType, setSelectedType] = useState("cherche");
  const [selectedCategory, setSelectedCategory] = useState("Tous");
  const [selectedCity, setSelectedCity] = useState("");
  const [maxDistance, setMaxDistance] = useState(10);

  // Categories qui correspondent exactement à PublierScreen
  const categories = [
    "Tous", // Nouvelle catégorie pour voir toutes les publications
    "Ménage",
    "Cuisine", 
    "Garde d'enfants", // Correction: "Garde d'enfants" comme dans PublierScreen
    "Petits travaux",
    "Transport",
    "Autres" // Correction: "Autres" comme dans PublierScreen
  ];



  const clearFilters = () => {
    setSelectedType("cherche");
    setSelectedCategory("Tous");
    setSelectedCity("");
    setMaxDistance(10);
  };

  const handleSearch = async () => {
    if (selectedType && selectedCategory) {
      // Rafraîchir explicitement les publications avant la recherche
      if (typeof refreshPublications === 'function') {
        await refreshPublications(true); // forceClearCache = true
      }
      // Logique inversée : si je cherche "Un travail", je veux voir les "propose" (offres d'emploi)
      // Si je cherche "Un prestataire", je veux voir les "cherche" (demandes de services)
      const searchType = selectedType === "cherche" ? "propose" : "cherche";
      // Navigue vers l'écran des résultats avec les filtres
      navigation.navigate("SearchResults", {
        filters: {
          type: searchType,
          category: selectedCategory === "Tous" ? "" : selectedCategory, // Si "Tous", on passe une string vide
          city: selectedCity,
          maxDistance: maxDistance
        }
      });
    }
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
          
          <Text style={styles.headerTitle}>Recherche</Text>
          
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>
      </View>

      {/* Contenu des filtres */}
      <ScrollView 
        style={styles.filtersContent}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        
        {/* Section Type */}
        <View style={styles.filterSection}>
          <Text style={styles.filterSectionTitle}>Je recherche</Text>
          <Text style={styles.filterSectionSubtitle}>Que souhaitez-vous trouver ?</Text>
          <View style={styles.typeButtons}>
            {[
              { key: "cherche", label: "Un travail", icon: "briefcase" },
              { key: "propose", label: "Un prestataire", icon: "people" }
            ].map((type) => (
              <TouchableOpacity
                key={type.key}
                style={[
                  styles.typeButton,
                  selectedType === type.key && styles.typeButtonActive
                ]}
                onPress={() => setSelectedType(type.key)}
              >
                <Ionicons 
                  name={type.icon} 
                  size={24} 
                  color={selectedType === type.key ? "#ffffff" : Colors.primary} 
                />
                <Text style={[
                  styles.typeButtonText,
                  selectedType === type.key && styles.typeButtonTextActive
                ]}>
                  {type.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Section Catégorie */}
        <View style={styles.filterSection}>
          <Text style={styles.filterSectionTitle}>Catégorie</Text>
          <Text style={styles.filterSectionSubtitle}>Dans quel domaine ?</Text>
          <View style={styles.categoryGrid}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category}
                style={[
                  styles.categoryItem,
                  selectedCategory === category && styles.categoryItemActive
                ]}
                onPress={() => setSelectedCategory(category)}
              >
                <Ionicons 
                  name={getCategoryIcon(category)} 
                  size={20} 
                  color={selectedCategory === category ? "#ffffff" : Colors.primary} 
                />
                <Text style={[
                  styles.categoryItemText,
                  selectedCategory === category && styles.categoryItemTextActive
                ]}>
                  {category}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Section Localisation */}
        <View style={styles.filterSection}>
          <Text style={styles.filterSectionTitle}>Localisation</Text>
          <Text style={styles.filterSectionSubtitle}>Où chercher ?</Text>
          <View style={styles.locationInputContainer}>
            <View style={styles.locationInput}>
              <Ionicons name="location-outline" size={20} color={Colors.textSecondary} />
              <TextInput
                style={styles.locationTextInput}
                placeholder="Tapez le nom d'une ville..."
                value={selectedCity}
                onChangeText={setSelectedCity}
                placeholderTextColor={Colors.textSecondary}
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
              />
              {selectedCity.length > 0 && (
                <TouchableOpacity onPress={() => setSelectedCity("")}>
                  <Ionicons name="close" size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
            
            {/* Suggestions - même logique que PublierScreen */}
            {selectedCity.length > 0 && (
              <View style={styles.suggestions}>
                {senegalCities
                  .filter(city => 
                    city.name && 
                    city.name.toLowerCase().includes(selectedCity.toLowerCase()) &&
                    city.name.toLowerCase() !== selectedCity.toLowerCase()
                  )
                  .slice(0, 5)
                  .map((city, idx) => (
                    <TouchableOpacity
                      key={city.name + "-" + idx}
                      style={styles.suggestionItem}
                      onPress={() => setSelectedCity(city.name)}
                    >
                      <Ionicons name="location" size={16} color={Colors.textSecondary} />
                      <Text style={styles.suggestionText}>{city.name}</Text>
                    </TouchableOpacity>
                  ))}
              </View>
            )}
          </View>
        </View>

        {/* Section Distance */}
        {selectedCity && (
          <View style={styles.filterSection}>
            <Text style={styles.filterSectionTitle}>
              Distance maximale: {maxDistance} km
            </Text>
            <Text style={styles.filterSectionSubtitle}>
              Rayon de recherche autour de {selectedCity}
            </Text>
            <View style={styles.sliderContainer}>
              <Slider
                style={styles.slider}
                minimumValue={1}
                maximumValue={50}
                value={maxDistance}
                onValueChange={(value) => setMaxDistance(Math.round(value))}
                minimumTrackTintColor={Colors.primary}
                maximumTrackTintColor={Colors.border}
                thumbStyle={{ backgroundColor: Colors.primary }}
              />
              <View style={styles.sliderLabels}>
                <Text style={styles.sliderLabel}>1 km</Text>
                <Text style={styles.sliderLabel}>50 km</Text>
              </View>
            </View>
          </View>
        )}

        {/* Bouton de recherche intégré dans le scroll */}
        <View style={styles.searchButtonSection}>
          <TouchableOpacity
            style={[
              styles.searchButton,
              (!selectedType || !selectedCategory) && styles.searchButtonDisabled
            ]}
            onPress={handleSearch}
            disabled={!selectedType || !selectedCategory}
          >
            <Ionicons name="search" size={18} color="#ffffff" />
            <Text style={styles.searchButtonText}>
              Rechercher
            </Text>
          </TouchableOpacity>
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
  filtersContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  scrollContent: {
    paddingBottom: 20, // Espace supplémentaire en bas
  },


  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingTop: 50,
  },
  modalTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  clearFiltersText: {
    ...Typography.button,
    color: Colors.primary,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 16,
  },
  filterSection: {
    marginVertical: 24,
  },
  filterSectionTitle: {
    ...Typography.h3,
    color: Colors.text,
    marginBottom: 8,
  },
  filterSectionSubtitle: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  typeButtons: {
    flexDirection: "row",
    gap: 12,
  },
  typeButton: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  typeButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  typeButtonText: {
    ...Typography.button,
    color: Colors.text,
    marginTop: 8,
    textAlign: "center",
  },
  typeButtonTextActive: {
    color: "#ffffff",
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  categoryItem: {
    width: (width - Math.max(56, width * 0.15)) / 2,
    minWidth: 140,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: Math.max(12, width * 0.03),
    paddingVertical: Math.max(12, width * 0.03),
    alignItems: "center",
    justifyContent: "center",
  },
  categoryItemActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  categoryItemText: {
    ...Typography.caption,
    color: Colors.text,
    marginTop: 8,
    textAlign: "center",
  },
  categoryItemTextActive: {
    color: "#ffffff",
  },
  locationInputContainer: {
    position: "relative",
    zIndex: 1000,
  },
  locationInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  locationTextInput: {
    flex: 1,
    marginLeft: 8,
    ...Typography.body1,
    color: Colors.text,
  },
  suggestions: {
    backgroundColor: Colors.surface,
    borderRadius: 8,
    marginTop: 8,
    elevation: 2,
    maxHeight: 200,
  },
  suggestionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  suggestionText: {
    color: Colors.text,
    fontSize: 14,
    marginLeft: 8,
  },
  sliderContainer: {
    paddingHorizontal: 8,
  },
  slider: {
    width: "100%",
    height: 40,
    marginBottom: 8,
  },
  sliderLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sliderLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  searchButtonSection: {
    paddingHorizontal: 16,
    paddingVertical: 32, // Plus d'espace vertical pour une meilleure séparation
    marginTop: 16, // Espacement par rapport à la section précédente
    marginBottom: 32, // Espace en bas pour éviter la coupure
  },
  searchButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%", // Utilise toute la largeur disponible
    elevation: 3,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  searchButtonDisabled: {
    backgroundColor: Colors.textSecondary,
  },
  searchButtonText: {
    ...Typography.button,
    color: "#ffffff",
    marginLeft: 8,
    fontWeight: "700",
    fontSize: 16,
  },
});