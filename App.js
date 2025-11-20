import Purchases from 'react-native-purchases';
import { Platform } from 'react-native';
import React, { useEffect, useState } from 'react';
import * as Sentry from '@sentry/react-native';

import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { Provider as PaperProvider } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator } from 'react-native';

import { AppProvider, useApp } from './contexts/AppContextVille';


import MainTabs from './navigation/MainTabs';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import ChatScreen from './screens/ChatScreen';
import EditProfilScreen from './screens/EditProfilScreen';
import CompleteProfileScreen from './screens/CompleteProfileScreen';
import PremiumPaywallScreen from './screens/PremiumPaywallScreen';

Sentry.init({
  dsn: 'https://c769daa99f0e3c4715ae288ae7157ca2@o4510069083734016.ingest.de.sentry.io/4510069123252304', // Remplace par ton vrai DSN Sentry
  tracesSampleRate: 1.0,
});

const Stack = createStackNavigator();

// ✅ THEME PAPER
const theme = {
  colors: {
    primary: '#2ecc71',
    accent: '#3498db',
    background: '#f8f9fa',
    surface: '#ffffff',
    text: '#2c3e50',
    error: '#e74c3c',
    onSurface: '#34495e',
    placeholder: '#95a5a6'
  },
};

// ✅ COMPOSANT NAVIGATION PRINCIPAL
function AppNavigation() {
  const { isLoggedIn, isLoading, isInitialized, user } = useApp();
  const [profileChecked, setProfileChecked] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);

  useEffect(() => {
    // Initialisation RevenueCat
    Purchases.configure({
      apiKey: 'app_1_RBIEMZGyOEvXMJUKfMRFJ1xehXI', // Clé SDK RevenueCat production
      appUserID: user?.id || null
    });
  }, [user]);

  useEffect(() => {
    // Correction : ne jamais afficher CompleteProfileScreen si pas connecté
    if (isLoggedIn && user) {
      if (user.profileCompleted === false) {
        setNeedsProfile(true);
      } else {
        setNeedsProfile(false);
      }
      setProfileChecked(true);
    } else {
      setProfileChecked(false);
      setNeedsProfile(false);
    }
  }, [isLoggedIn, user]);

  if (!isInitialized || isLoading || (isLoggedIn && !profileChecked)) {
    return (
      <View style={{ 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center',
        backgroundColor: '#2ecc71'
      }}>
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="light" backgroundColor="#27ae60" />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isLoggedIn ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : needsProfile ? (
          <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen 
              name="Chat" 
              component={ChatScreen}
              options={{
                headerShown: false,
                presentation: 'modal',
                animationTypeForReplace: 'push',
                gestureEnabled: true,
              }}
            />
            <Stack.Screen 
              name="EditProfil" 
              component={EditProfilScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="PremiumPaywall" 
              component={PremiumPaywallScreen}
              options={{
                headerShown: false,
                presentation: 'modal',
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ✅ APP PRINCIPAL
export default function App() {
  return (
    <PaperProvider theme={theme}>
      <AppProvider>
        <AppNavigation />
      </AppProvider>
    </PaperProvider>
  );
}