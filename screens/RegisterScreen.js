import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Alert, KeyboardAvoidingView, Platform, StatusBar } from 'react-native';
import { 
  Card, 
  Text, 
  TextInput, 
  Button, 
  Switch, 
  Title,
  Paragraph,
  IconButton,
  Chip
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../contexts/AppContextVille';
import AppIcon from '../components/AppIcon';

export default function RegisterScreen({ navigation }) {
  const { register, isLoading } = useApp();
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });



  const handleRegister = async () => {
    // Validation des champs
    if (!formData.name?.trim()) {
      Alert.alert('Erreur', 'Veuillez saisir votre nom complet.');
      return;
    }
    if (!formData.email?.trim()) {
      Alert.alert('Erreur', 'Veuillez saisir votre email.');
      return;
    }
    // Validation email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      Alert.alert('Erreur', 'Format email invalide. Exemple: nom@example.com');
      return;
    }
    if (!formData.password) {
      Alert.alert('Erreur', 'Veuillez saisir un mot de passe.');
      return;
    }
    if (formData.password.length < 6) {
      Alert.alert('Erreur', 'Le mot de passe doit faire au moins 6 caractères.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }
    // Inscription
    const userData = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      password: formData.password.trim(),
      phone: formData.phone.trim(),
    };
    const success = await register(userData);
    if (success) {
      // Navigation automatique gérée dans AppContext
      console.log('✅ Inscription réussie');
    }
  };

  const updateField = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF0E6" />
      <KeyboardAvoidingView 
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header harmonisé avec Login */}
          <View style={{ alignItems: 'center', marginBottom: 10 }}>
            <IconButton
              icon="arrow-left"
              iconColor="#8B4513"
              size={28}
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            />
            <AppIcon size={110} />
            <Text style={{ fontSize: 36, fontWeight: 'bold', color: '#8B4513', marginTop: 12, marginBottom: 4, textAlign: 'center' }}>Nopal Ma</Text>
            <Text style={{ fontSize: 16, color: '#A0522D', textAlign: 'center', marginBottom: 12, fontStyle: 'italic' }}>
              Ensemble pour l'entraide locale
            </Text>
            <View style={{ backgroundColor: '#FFF8DC', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 18, alignSelf: 'center', marginBottom: 10, borderWidth: 1, borderColor: '#E5D1A3', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } }}>
              <Text style={{ fontSize: 22, fontWeight: 'bold', color: '#8B4513', textAlign: 'center', letterSpacing: 0.5 }}>Créer un compte</Text>
            </View>
            <Paragraph style={[styles.subtitle, { color: '#A0522D' }]}>Rejoignez la communauté Solidarité Locale Dakar</Paragraph>
          </View>

          {/* Formulaire */}
          <Card style={[styles.formCard, { backgroundColor: '#FAF0E6', borderColor: '#E5D1A3', borderWidth: 1 }] }>
            <Card.Content>
              {/* Informations personnelles */}
              <Text style={[styles.sectionTitle, { color: '#8B4513' }]}>📋 Informations personnelles</Text>


              <TextInput
                label="Nom complet *"
                value={formData.name}
                onChangeText={(text) => updateField('name', text)}
                mode="outlined"
                style={[styles.input, { backgroundColor: '#FFF' }]}
                placeholder="Votre nom et prénom"
                autoCapitalize="words"
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
                left={<TextInput.Icon icon="account" />}
              />

              <TextInput
                label="Email *"
                value={formData.email}
                onChangeText={(text) => updateField('email', text.toLowerCase())}
                mode="outlined"
                style={[styles.input, { backgroundColor: '#FFF' }]}
                placeholder="exemple@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                left={<TextInput.Icon icon="email" />}
              />

              <TextInput
                label="Téléphone (optionnel)"
                value={formData.phone}
                onChangeText={(text) => updateField('phone', text)}
                mode="outlined"
                style={[styles.input, { backgroundColor: '#FFF' }]}
                placeholder="77 123 45 67"
                keyboardType="phone-pad"
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
                left={<TextInput.Icon icon="phone" />}
              />

              {/* Mot de passe */}
              <Text style={[styles.sectionTitle, { color: '#8B4513' }]}>🔐 Sécurité</Text>
              <TextInput
                label="Mot de passe *"
                value={formData.password}
                onChangeText={(text) => updateField('password', text)}
                mode="outlined"
                style={[styles.input, { backgroundColor: '#FFF' }]}
                secureTextEntry
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
                left={<TextInput.Icon icon="lock" />}
              />
              <TextInput
                label="Confirmer le mot de passe *"
                value={formData.confirmPassword}
                onChangeText={(text) => updateField('confirmPassword', text)}
                mode="outlined"
                style={[styles.input, { backgroundColor: '#FFF' }]}
                secureTextEntry
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                textContentType="none"
                placeholder="Retapez votre mot de passe"
                left={<TextInput.Icon icon="lock-check" />}
              />
            </Card.Content>
          </Card>

          {/* Boutons */}
          <View style={styles.buttonsContainer}>
            <Button
              mode="contained"
              onPress={handleRegister}
              style={[styles.registerButton, { borderRadius: 16, backgroundColor: '#8B4513' }]}
              contentStyle={styles.buttonContent}
              loading={isLoading}
              disabled={isLoading}
              icon="account-plus"
              labelStyle={{ color: '#fff', fontWeight: 'bold' }}
            >
              {isLoading ? 'Création en cours...' : 'Créer mon compte'}
            </Button>

            <Button
              mode="outlined"
              onPress={() => navigation.navigate('Login')}
              style={[styles.loginButton, { borderRadius: 16, borderWidth: 1.5, borderColor: '#8B4513' }]}
              labelStyle={{ color: '#8B4513', fontWeight: 'bold' }}
            >
              Déjà un compte ? Se connecter
            </Button>
          </View>

          {/* Info */}
          <Card style={[styles.infoCard, { backgroundColor: '#FFF8DC', borderColor: '#E5D1A3', borderWidth: 1 }] }>
            <Card.Content>
              <Text style={[styles.infoTitle, { color: '#A0522D' }]}>📧 Connexion par email</Text>
              <Text style={[styles.infoText, { color: '#A0522D' }]}>Votre email sera votre identifiant de connexion. Le téléphone est optionnel et utilisé uniquement pour contact.</Text>
            </Card.Content>
          </Card>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF0E6',
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2c3e50',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#7f8c8d',
    textAlign: 'center',
    marginTop: 5,
  },
  formCard: {
    elevation: 3,
    borderRadius: 15,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 15,
    marginTop: 10,
  },
  input: {
    marginBottom: 15,
    backgroundColor: '#ffffff',
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#2c3e50',
    marginBottom: 10,
    marginTop: 5,
  },
  chipsContainer: {
    marginBottom: 20,
  },
  chip: {
    marginRight: 8,
    marginBottom: 8,
  },
  selectedChip: {
    backgroundColor: '#2ecc71',
  },
  selectedChipText: {
    color: '#ffffff',
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ecf0f1',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },
  switchContent: {
    flex: 1,
    marginRight: 15,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 5,
  },
  switchDescription: {
    fontSize: 14,
    color: '#7f8c8d',
  },
  buttonsContainer: {
    marginTop: 10,
    marginBottom: 20,
  },
  registerButton: {
    backgroundColor: '#2ecc71',
    marginBottom: 10,
    borderRadius: 25,
  },
  buttonContent: {
    paddingVertical: 8,
  },
  loginButton: {
    marginTop: 5,
  },
  infoCard: {
    backgroundColor: '#e8f5e8',
    elevation: 1,
    borderRadius: 10,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2ecc71',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#27ae60',
    lineHeight: 20,
  },
});