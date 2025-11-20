
import React, { useState, useEffect } from "react";
import { View, StyleSheet, Text, TextInput, Button, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useApp } from "../contexts/AppContextVille";

export default function CompleteProfileScreen({ navigation }) {
  const [nom, setNom] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { updateUserProfile } = useApp();

  // Pré-remplir le nom si déjà fourni (ex: Sign in with Apple)
  useEffect(() => {
    // Si navigation ou params contient un nom Apple, le pré-remplir
    if (navigation?.route?.params?.appleFullName) {
      setNom(navigation.route.params.appleFullName);
    }
  }, [navigation]);

  const handleSave = async () => {
    if (!nom.trim()) {
      Alert.alert("Erreur", "Veuillez saisir votre nom complet.");
      return;
    }
    if (!phone.trim()) {
      Alert.alert("Erreur", "Veuillez saisir votre numéro de téléphone.");
      return;
    }
    // Validation numéro sénégalais : +221XXXXXXXXX ou 7[05678]XXXXXXX
    const phoneClean = phone.trim().replace(/\s+/g, "");
    const senegalRegex = /^(\+221)?(7[05678])[0-9]{7}$/;
    if (!senegalRegex.test(phoneClean)) {
      Alert.alert("Erreur", "Le numéro doit être un numéro sénégalais valide (ex: 77XXXXXXX ou +22177XXXXXXX).");
      return;
    }
    setIsLoading(true);
    try {
      // Utilise la logique du contexte pour garantir profileCompleted et permissions correctes
      const result = await updateUserProfile({ nom: nom.trim(), phone: phone.trim() });
      if (result && result.success) {
        navigation.replace("MainTabs");
      } else {
        throw new Error(result && result.error ? result.error : "Impossible d'enregistrer le profil.");
      }
    } catch (e) {
      Alert.alert("Erreur", e.message || "Impossible d'enregistrer le profil.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    >
      <View style={styles.container}>
        <Text style={styles.title}>Complétez votre profil</Text>
        {/* Si le nom est déjà pré-rempli (ex: Apple), ne pas demander */}
        {nom ? null : (
          <TextInput
            style={styles.input}
            placeholder="Nom complet"
            value={nom}
            onChangeText={setNom}
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="Téléphone"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="off"
          autoCorrect={false}
          importantForAutofill="no"
          textContentType="none"
        />
        <Button title={isLoading ? "Enregistrement..." : "Enregistrer"} onPress={handleSave} disabled={isLoading} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FAF0E6",
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 24,
    color: "#8B4513",
  },
  input: {
    width: "100%",
    maxWidth: 350,
    padding: 12,
    borderWidth: 1,
    borderColor: "#DEB887",
    borderRadius: 10,
    marginBottom: 18,
    backgroundColor: "#FFF8DC",
    fontSize: 16,
  },
});
