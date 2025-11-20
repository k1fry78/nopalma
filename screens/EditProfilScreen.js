import React, { useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Alert, StatusBar, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import {
  Card, Button, TextInput, Text, IconButton
} from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContextVille';
import { Colors, Spacing, Typography, CommonStyles } from '../constants/Theme';

export default function EditProfilScreen({ navigation }) {
  const { user, updateUserProfile } = useApp();
  const [formData, setFormData] = useState({
    nom: '',
    email: '',
    phone: ''
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        nom: user.nom || '',
        email: user.email || '',
        phone: user.phone || user.telephone || ''
      });
    }
  }, [user]);

  const handleSave = async () => {
    // Validation des champs
    if (!formData.nom.trim()) {
      Alert.alert('Erreur', 'Le nom ne peut pas être vide');
      return;
    }

    if (formData.email && !formData.email.includes('@')) {
      Alert.alert('Erreur', 'Email invalide');
      return;
    }

    if (formData.phone) {
      // Validation du numéro de téléphone sénégalais
      const phoneRegex = /^(77|78|76|70|75)[0-9]{7}$/;
      const cleanPhone = formData.phone.replace(/\s/g, '');
      if (!phoneRegex.test(cleanPhone)) {
        Alert.alert('Erreur', 'Numéro de téléphone invalide\nFormat attendu: 77 123 45 67');
        return;
      }
    }

    setLoading(true);
    try {
      const updateData = {
        nom: formData.nom.trim(),
        email: formData.email.trim(),
        phone: formData.phone.replace(/\s/g, ''),
        name: formData.nom.trim() // Compatibilité
      };

      await updateUserProfile(updateData);
      Alert.alert(
        'Succès ✅',
        'Informations mises à jour avec succès !',
        [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]
      );
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de mettre à jour les informations');
      console.error('Erreur mise à jour profil:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigation.goBack();
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      {/* Header moderne avec gradient */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation?.goBack?.()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Modifier le profil</Text>
          <Text style={styles.headerSubtitle}>Mettez vos informations à jour</Text>
        </View>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView 
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Card principale avec design moderne */}
        <View style={styles.mainCard}>
          {/* Icône de profil */}
          <View style={styles.profileIconContainer}>
            <View style={styles.profileIcon}>
              <Ionicons name="person" size={32} color={Colors.primary} />
            </View>
          </View>

          {/* Titre de la section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Informations personnelles</Text>
            <Text style={styles.sectionSubtitle}>Modifiez vos données de profil</Text>
          </View>

          {/* Formulaire avec design amélioré */}
          <View style={styles.formContainer}>
            {/* Nom */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelContainer}>
                <Ionicons name="person" size={20} color={Colors.primary} />
                <Text style={styles.inputLabel}>Nom complet</Text>
                <Text style={styles.required}>*</Text>
              </View>
              <TextInput
                value={formData.nom}
                onChangeText={(text) => setFormData({...formData, nom: text})}
                mode="outlined"
                style={styles.modernInput}
                placeholder="Votre nom complet"
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
                outlineColor={Colors.border}
                activeOutlineColor={Colors.primary}
                theme={{
                  colors: {
                    background: Colors.surface,
                    outline: Colors.border,
                    primary: Colors.primary,
                  }
                }}
              />
            </View>

            {/* Téléphone */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelContainer}>
                <Ionicons name="call" size={20} color={Colors.primary} />
                <Text style={styles.inputLabel}>Numéro de téléphone</Text>
              </View>
              <TextInput
                value={formData.phone}
                onChangeText={(text) => setFormData({...formData, phone: text})}
                mode="outlined"
                style={styles.modernInput}
                keyboardType="phone-pad"
                placeholder="77 123 45 67"
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
                outlineColor={Colors.border}
                activeOutlineColor={Colors.primary}
                theme={{
                  colors: {
                    background: Colors.surface,
                    outline: Colors.border,
                    primary: Colors.primary,
                  }
                }}
              />
              <Text style={styles.inputHint}>Format: 77 123 45 67 (numéro sénégalais)</Text>
            </View>
          </View>

          {/* Boutons d'action modernes */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleSave}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <View style={styles.buttonContent}>
                  <Text style={styles.primaryButtonText}>Enregistrement...</Text>
                </View>
              ) : (
                <View style={styles.buttonContent}>
                  <Ionicons name="checkmark" size={20} color={Colors.white} />
                  <Text style={styles.primaryButtonText}>Enregistrer</Text>
                </View>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.secondaryButton, loading && styles.buttonDisabled]}
              onPress={handleCancel}
              disabled={loading}
              activeOpacity={0.8}
            >
              <View style={styles.buttonContent}>
                <Ionicons name="close" size={20} color={Colors.primary} />
                <Text style={styles.secondaryButtonText}>Annuler</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...CommonStyles.shadow,
    elevation: 8,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    ...Typography.h3,
    color: "#ffffff",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 16,
  },
  headerSubtitle: {
    ...Typography.caption,
    color: Colors.textLight,
    opacity: 0.9,
  },
  headerPlaceholder: {
    width: 44,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  mainCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: Spacing.xxl,
    ...CommonStyles.shadow,
    elevation: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    shadowOpacity: 0.1,
  },
  profileIconContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  profileIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: Colors.primaryLight,
  },
  sectionHeader: {
    alignItems: 'center',
    marginBottom: Spacing.xxxl,
  },
  sectionTitle: {
    ...Typography.h2,
    marginBottom: Spacing.sm,
  },
  sectionSubtitle: {
    ...Typography.caption,
    textAlign: 'center',
  },
  formContainer: {
    marginBottom: Spacing.xxxl,
  },
  inputGroup: {
    marginBottom: Spacing.xxl,
  },
  inputLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.sm,
  },
  inputLabel: {
    ...Typography.body,
    fontWeight: '600',
    marginLeft: Spacing.md,
    flex: 1,
  },
  required: {
    ...Typography.body,
    color: Colors.error,
    fontWeight: 'bold',
  },
  modernInput: {
    backgroundColor: Colors.surface,
    fontSize: 16,
    borderRadius: 12,
  },
  inputHint: {
    ...Typography.small,
    marginTop: Spacing.sm,
    marginLeft: Spacing.md,
    fontStyle: 'italic',
  },
  actionButtons: {
    gap: Spacing.lg,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xxl,
    ...CommonStyles.shadow,
    elevation: 4,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 16,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xxl,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  primaryButtonText: {
    ...Typography.body,
    color: Colors.white,
    fontWeight: '600',
  },
  secondaryButtonText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});