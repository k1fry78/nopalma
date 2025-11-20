// (removed misplaced premiumInviteCard, premiumInviteTitle, premiumInviteDesc styles)
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  TextInput,
  Alert,
} from "react-native";
import { Card, FAB, Surface } from "react-native-paper";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebase";
// AccueilScreen utilise uniquement les publications du contexte - pas de requête Firebase directe
import {
  Colors,
  Spacing,
  Typography,
  CommonStyles,
  CategoryColors,
} from "../constants/Theme";
import { useApp } from "../contexts/AppContextVille";
import AppIcon from "../components/AppIcon";

const { width } = Dimensions.get("window");

function AccueilScreen({ navigation }) {
  const { user, userData, publications, refreshPublications } = useApp();
  const [isLoading, setIsLoading] = useState(false);

  // Services populaires simplifiés
  const categories = [
    { name: "Ménage", emoji: "🧹", color: "#4ECDC4" },
    { name: "Cuisine", emoji: "👩‍🍳", color: "#45B7D1" }, 
    { name: "Garde d'enfants", emoji: "👶", color: "#96CEB4" },
    { name: "Autres", emoji: "⚡", color: "#FECA57" },
  ];

  // Utiliser les publications du contexte (les 5 premières pour l'accueil)
  const recentAnnonces = publications.slice(0, 5);

  const navigateToAnnonce = (annonce) => {
    navigation.navigate("ServiceDetail", { publication: annonce });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      {/* Header simplifié avec message de bienvenue */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.welcomeText}>
             Nopal Ma
            </Text>
            <Text style={styles.headerSubtitle}>
              Que recherchez-vous aujourd'hui ?
            </Text>
          </View>
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        

        {/* Message Premium ou invitation */}
        {user?.isPremium ? (
          <View style={styles.premiumBadgeContainer}>
            <View style={styles.premiumBadge}>
              <Ionicons name="star" size={20} color="#FFD700" />
              <Text style={styles.premiumText}>
                ✨ Vous êtes Premium ! Profitez de tous les avantages exclusifs
              </Text>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.premiumPromoCard}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('Profil')}
          >
            <Ionicons name="star" size={22} color="#fff" style={{ marginRight: 10 }} />
            <View style={styles.premiumPromoTextBox}>
              <Text style={styles.premiumPromoTitle}>Premium <Ionicons name="star" size={14} color="#FFD700" /></Text>
              <Text style={styles.premiumPromoDesc}>Accès carte + Contacts illimités + Boost publication</Text>
            </View>
            <View style={styles.premiumPromoPriceBox}>
              <Text style={styles.premiumPromoPrice}>1700</Text>
              <Text style={styles.premiumPromoUnit}>CFA/mois</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Actions rapides */}
        <View style={styles.quickActions}>
          <TouchableOpacity 
            style={[styles.actionButton, {backgroundColor: Colors.primary}]}
            onPress={() => navigation.navigate("Recherche")}
          >
            <Ionicons name="search" size={24} color="white" />
            <Text style={styles.actionText}>Chercher</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, {backgroundColor: Colors.success}]}
            onPress={() => navigation.navigate("Publier")}
          >
            <Ionicons name="add" size={24} color="white" />
            <Text style={styles.actionText}>Publier</Text>
          </TouchableOpacity>
        </View>

        {/* Catégories populaires simplifiées */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Services populaires</Text>
          <View style={styles.categoriesGrid}>
            {categories.map((category, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.categoryCard, {backgroundColor: category.color}]}
                onPress={() => navigation.navigate("Recherche", { category: category.name })}
              >
                <Text style={styles.categoryEmoji}>{category.emoji}</Text>
                <Text style={styles.categoryName}>{category.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Annonces récentes simplifiées */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Dernières annonces</Text>
            <TouchableOpacity onPress={() => navigation.navigate("Recherche")}>
              <Text style={styles.viewAllText}>Voir tout</Text>
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <Text style={styles.loadingText}>Chargement...</Text>
          ) : recentAnnonces.length > 0 ? (
            <View>
              {recentAnnonces.map((annonce, index) => (
                <TouchableOpacity
                  key={annonce.id || index}
                  style={styles.simpleAnnonceCard}
                  onPress={() => navigateToAnnonce(annonce)}
                >
                  <View style={styles.annonceContent}>
                    <View style={styles.annonceMain}>
                      <Text style={styles.simpleTitle} numberOfLines={2}>
                        {annonce.title || annonce.titre || "Sans titre"}
                      </Text>
                      <Text style={styles.simpleLocation}>
                        📍 {annonce.location || annonce.lieu || "Non spécifié"}
                      </Text>
                    </View>
                    <Text style={styles.simplePrice}>
                      {annonce.price || annonce.tarif || "À négocier"}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Aucune annonce récente</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bouton flottant pour publier */}
      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: Colors.primary }]}
        color="#ffffff"
        onPress={() => navigation.navigate("Publier")}
      />
    </View>
  );
}

export default AccueilScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: StatusBar.currentHeight || 44,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  welcomeText: {
    ...Typography.h3,
    color: "#ffffff",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: Colors.white,
    opacity: 0.9,
  },
  headerIconContainer: {
    width: 60,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIcon: {
    width: '90%',
    height: '90%',
    maxWidth: 55,
    maxHeight: 55,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  
  // Container Premium
  premiumContainer: {
    marginBottom: 12,
  },

  // Badge Premium
  premiumBadgeContainer: {
    marginBottom: 12,
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF9E6',
    borderWidth: 1,
    borderColor: '#FFD700',
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  premiumText: {
    flex: 1,
    fontSize: 14,
    color: '#B8860B',
    fontWeight: '600',
  },

  // Card Promo Premium
  premiumPromoCard: {
    backgroundColor: '#C0392B',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 18,
    marginHorizontal: 0,
    marginTop: 18,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#C0392B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  premiumPromoTextBox: {
    flex: 1,
    marginLeft: 10,
  },
  premiumPromoTitle: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 2,
  },
  premiumPromoDesc: {
    color: '#fff',
    fontSize: 13,
    opacity: 0.85,
  },
  premiumPromoPriceBox: {
    alignItems: 'flex-end',
    marginLeft: 16,
  },
  premiumPromoPrice: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 22,
    lineHeight: 22,
  },
  premiumPromoUnit: {
    color: '#fff',
    fontSize: 11,
    opacity: 0.8,
    marginTop: 2,
  },

  // Actions rapides
  quickActions: {
    flexDirection: "row",
    marginBottom: 16,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  actionText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  section: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  viewAllText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: "500",
  },

  // Catégories
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  categoryCard: {
    width: "48%",
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  categoryEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
  },
  // Annonces simples
  simpleAnnonceCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  annonceContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  annonceMain: {
    flex: 1,
  },
  simpleTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  simpleLocation: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  simplePrice: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.primary,
    marginLeft: 12,
  },
  // États vides et chargement
  emptyState: {
    alignItems: "center",
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  loadingText: {
    textAlign: "center",
    fontSize: 16,
    color: Colors.textSecondary,
    padding: 20,
  },
  
  // FAB
  fab: {
    position: "absolute",
    margin: 20,
    right: 0,
    bottom: 0,
    elevation: 8,
  },
});
