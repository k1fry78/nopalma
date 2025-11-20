import React from "react";
import * as AppleAuthentication from "expo-apple-authentication";
import { getAuth, signInWithCredential, OAuthProvider } from "firebase/auth";
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  Text,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import {
  TextInput,
  Button,
  SegmentedButtons,
  IconButton,
  Surface,
  Avatar,
} from "react-native-paper";
import { useApp } from "../contexts/AppContextVille";
import AppIcon from "../components/AppIcon";
const { width, height } = Dimensions.get("window");



export default function LoginScreen({ navigation }) {
  // ...existing code...

  // Fonction de connexion avec Apple
  const handleAppleLogin = async () => {
    try {
      const appleCredential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      const provider = new OAuthProvider('apple.com');
      const credential = provider.credential({
        idToken: appleCredential.identityToken,
        rawNonce: '', // optionnel
      });
      await signInWithCredential(getAuth(), credential);
    } catch (e) {
      if (e.code !== 'ERR_CANCELED') {
        Alert.alert('Erreur', "La connexion avec Apple a échoué. Veuillez réessayer.");
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    >
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FAF0E6" />
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoContainer}>
            <AppIcon size={110} />
            <Text
              style={{
                fontSize: 36,
                fontWeight: "bold",
                color: "#8B4513",
                marginTop: 12,
                marginBottom: 4,
                textAlign: "center",
              }}
            >
              Nopal Ma
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: "#A0522D",
                textAlign: "center",
                marginBottom: 12,
                fontStyle: "italic",
              }}
            >
              Trouvez de l’aide près de chez vous, en toute simplicité ! Que
              vous cherchiez un emploi ou proposiez un service, notre appli vous
              connecte rapidement à la bonne personne.
            </Text>
          </View>
          <View
            style={{
              backgroundColor: "#FFF8DC",
              borderRadius: 14,
              paddingVertical: 8,
              paddingHorizontal: 18,
              alignSelf: "center",
              marginBottom: 18,
              borderWidth: 1,
              borderColor: "#E5D1A3",
              shadowColor: "#000",
              shadowOpacity: 0.04,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 2 },
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: "bold",
                color: "#000000",
                textAlign: "center",
                letterSpacing: 0.5,
              }}
            >
              Connexion rapide
            </Text>
          </View>
          <View style={styles.formContainer}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={5}
              style={{ width: 250, height: 48, alignSelf: 'center', marginVertical: 16 }}
              onPress={handleAppleLogin}
            />
            <Text style={{textAlign:'center', marginTop:16, color:'#8B4513', fontSize:15}}>
              Utilisez votre compte Apple pour vous connecter en toute sécurité.
            </Text>

          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FAF0E6", // Beige très clair
  },

  // ScrollView
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },

  // Header
  header: {
    paddingTop: 40,
    paddingBottom: 30,
    paddingHorizontal: 20,
    backgroundColor: "#8B4513", // Marron chocolat élégant
  },
  headerContent: {
    alignItems: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 25,
  },
  appName: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    marginBottom: 6,
    marginTop: 15,
    textShadowColor: "rgba(0,0,0,0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  appTagline: {
    fontSize: 14,
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
    fontStyle: "italic",
  },
  headerStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    width: "100%",
  },
  statBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: "center",
    minWidth: 70,
  },
  statNumber: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#ffffff",
  },
  statLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },

  // Mode selector
  modeContainer: {
    flexDirection: "row",
    backgroundColor: "#FAEBD7", // Blanc antique
    borderRadius: 16,
    padding: 4,
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 20,
    elevation: 3,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
  },
  modeButtonActive: {
    backgroundColor: "#D2B48C", // Tan
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#8B4513", // Marron
  },
  modeButtonTextActive: {
    color: "#ffffff",
  },

  // Form
  formContainer: {
    backgroundColor: "#FAEBD7", // Blanc antique
    borderRadius: 20,
    padding: 24,
    marginHorizontal: 20,
    marginBottom: 20,
    elevation: 4,
    borderWidth: 1,
    borderColor: "#DEB887", // Burlywood
  },
  formTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#8B4513", // Marron foncé
    textAlign: "center",
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 16,
    color: "#A0522D", // Sienna
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },

  // Inputs
  inputContainer: {
    marginBottom: 20,
  },
  input: {
    marginBottom: 16,
    backgroundColor: "#FAEBD7", // Blanc antique
  },
  inputOutline: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#D2B48C", // Tan
  },

  // Sections
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#8B4513", // Marron foncé
    marginBottom: 12,
    marginTop: 8,
  },

  // User type
  userTypeContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  userTypeCard: {
    flex: 1,
    backgroundColor: "#F5DEB3", // Wheat
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: "transparent",
  },
  userTypeCardActive: {
    backgroundColor: "#DEB887", // Burlywood
    borderColor: "#D2B48C", // Tan
  },
  userTypeIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  userTypeText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#8B4513", // Marron foncé
    marginBottom: 4,
  },
  userTypeTextActive: {
    color: "#8B4513", // Garder le marron même actif
  },
  userTypeDescription: {
    fontSize: 12,
    color: "#A0522D", // Sienna
    textAlign: "center",
  },

  // Chips
  chipsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 20,
  },
  chip: {
    backgroundColor: "#F5DEB3", // Wheat
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#DEB887", // Burlywood
  },
  chipSelected: {
    backgroundColor: "#8FBC8F", // Dark Sea Green (vert naturel)
    borderColor: "#228B22", // Forest Green
  },
  chipText: {
    fontSize: 14,
    color: "#8B4513", // Marron foncé
    fontWeight: "500",
  },
  chipTextSelected: {
    color: "#ffffff",
    fontWeight: "600",
  },

  // Info card
  infoCard: {
    backgroundColor: "#FFF8DC", // Cornsilk
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#DEB887", // Burlywood
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#B8860B", // Dark Goldenrod
    marginBottom: 12,
  },
  infoContent: {
    gap: 4,
  },
  infoItemTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#DAA520", // Goldenrod
    marginTop: 8,
    marginBottom: 4,
  },
  infoItem: {
    fontSize: 14,
    color: "#B8860B", // Dark Goldenrod
    marginLeft: 8,
  },

  // Buttons
  buttonContainer: {
    marginTop: 8,
  },
  buttonGradient: {
    borderRadius: 16,
    marginBottom: 16,
    elevation: 3,
  },
  primaryButton: {
    borderRadius: 16,
    paddingVertical: 8,
  },
  primaryButtonLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#ffffff",
  },
  switchModeButton: {
    alignItems: "center",
    paddingVertical: 12,
  },
  switchModeText: {
    fontSize: 14,
    color: "#A0522D", // Sienna
  },
  switchModeLink: {
    color: "#D2B48C", // Tan
    fontWeight: "600",
  },

  // Footer
  footer: {
    alignItems: "center",
    paddingVertical: 30,
    paddingHorizontal: 20,
  },
  footerText: {
    fontSize: 16,
    color: "#8B4513", // Marron foncé
    fontWeight: "600",
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: 14,
    color: "#A0522D", // Sienna
    textAlign: "center",
  },
});
