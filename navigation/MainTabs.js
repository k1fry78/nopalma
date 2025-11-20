import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View, StyleSheet, TouchableOpacity, Text, Animated } from 'react-native';
import { useApp } from '../contexts/AppContextVille';
import { Colors, Spacing, Typography, CommonStyles } from '../constants/Theme';

import AccueilScreen from '../screens/AccueilScreen';
import RechercheScreen from '../screens/RechercheScreen';
import SearchResultsScreen from '../screens/SearchResultsScreen';
import PublierScreen from '../screens/PublierScreen';
import ProfilScreen from '../screens/ProfilScreen';
import SupportScreen from '../screens/SupportScreen';
import ListePublicationsScreen from '../screens/ListePublicationsScreen';
import MessagesScreen from '../screens/MessagesScreen';
import ChatScreen from '../screens/ChatScreen';
import ServiceDetailScreen from '../screens/ServiceDetailScreen';
import CartePremiumScreen from '../screens/CartePremiumScreen';
import DataCleanupSettingsScreen from '../screens/DataCleanupSettingsScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

// ✅ COMPOSANT BADGE ANIMÉ AVEC NOMBRE
function AnimatedBadge({ count = 0 }) {
  const scaleValue = React.useRef(new Animated.Value(1)).current;
  
  React.useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    
    pulse.start();
    
    return () => pulse.stop();
  }, []);
  
  return (
    <Animated.View 
      style={[
        count > 99 ? styles.badgeNumber : styles.badgeDot,
        { transform: [{ scale: scaleValue }] }
      ]} 
    >
      {count > 0 && (
        <Text style={styles.badgeText}>
          {count > 99 ? '99+' : count.toString()}
        </Text>
      )}
    </Animated.View>
  );
}

// ✅ COMPOSANT POUR L'ICÔNE AVEC BADGE
function TabIcon({ iconName, size, color, hasUnreadMessages = false, unreadCount = 0 }) {
  return (
    <View style={styles.iconContainer}>
      <MaterialCommunityIcons name={iconName} size={size} color={color} />
      {hasUnreadMessages && <AnimatedBadge count={unreadCount} />}
    </View>
  );
}

// ✅ STACK POUR L'ACCUEIL (présentation de l'app)
function AccueilStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="AccueilMain" 
        component={AccueilScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="ServiceDetail" 
        component={ServiceDetailScreen}
        options={{
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}

// ✅ STACK POUR LA RECHERCHE (services et propositions)
function RechercheStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="RechercheMain" 
        component={RechercheScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="SearchResults" 
        component={SearchResultsScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="ServiceDetail" 
        component={ServiceDetailScreen}
        options={{
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}

// ✅ STACK POUR PUBLIER (ajouter services)
function PublierStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="PublierMain" 
        component={PublierScreen}
        options={{
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}

// ✅ STACK POUR LES MESSAGES (conversations)
function MessagesStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="MessagesMain" 
        component={MessagesScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="Chat" 
        component={ChatScreen}
        options={{
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}

// ✅ STACK POUR LE PROFIL
function ProfilStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen 
        name="Retour" 
        component={ProfilScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="ListePublications"
        component={ListePublicationsScreen}
        options={({ navigation }) => ({
          title: 'Mes publications',
          headerShown: true,
          headerTitleAlign: 'center',
          headerStyle: { backgroundColor: Colors.primary, elevation: 2, },
          headerTintColor: Colors.surface,
          headerLeft: () => (
            <MaterialCommunityIcons
              name="arrow-left"
              size={28}
              color={Colors.surface}
              style={{ marginLeft: 16 }}
              onPress={() => navigation.goBack()}
            />
          ),
        })}
      />
      <Stack.Screen
        name="Support"
        component={SupportScreen}
        options={{
          title: 'Support',
          headerShown: true,
          headerTitleAlign: 'center',
          headerStyle: { backgroundColor: Colors.primary, elevation: 2 },
          headerTintColor: Colors.surface,
        }}
      />
      <Stack.Screen
        name="DataCleanupSettings"
        component={DataCleanupSettingsScreen}
        options={{
          title: 'Nettoyage automatique',
          headerShown: false,
        }}
      />
    </Stack.Navigator>
  );
}

// ✅ TABS PRINCIPAL AVEC 5 ONGLETS ET BADGE MESSAGES
export default function MainTabs() {
  const { conversations, user } = useApp();

  // ✅ CALCULER LE NOMBRE TOTAL DE MESSAGES NON LUS ET CONVERSATIONS NON LUES
  const { hasUnreadMessages, totalUnreadCount, unreadConversationsCount } = React.useMemo(() => {
    if (!conversations || !Array.isArray(conversations) || !user?.id) {
      return { hasUnreadMessages: false, totalUnreadCount: 0, unreadConversationsCount: 0 };
    }
    
    let totalUnread = 0;
    let unreadConversations = 0;
    
    conversations.forEach(conversation => {
      if (!conversation || !conversation.unreadCount) return;
      
      const unreadCount = conversation.unreadCount;
      let conversationUnread = 0;
      
      // Si c'est un nombre simple
      if (typeof unreadCount === 'number') {
        conversationUnread = unreadCount;
      }
      // Si c'est un objet avec userId comme clé
      else if (typeof unreadCount === 'object' && unreadCount[user.id]) {
        conversationUnread = unreadCount[user.id] || 0;
      }
      
      if (conversationUnread > 0) {
        totalUnread += conversationUnread;
        unreadConversations += 1;
      }
    });
    
    console.log('📱 ONGLET Messages - Messages non lus:', totalUnread, 'Conversations non lues:', unreadConversations);
    return { 
      hasUnreadMessages: totalUnread > 0 || unreadConversations > 0, 
      totalUnreadCount: totalUnread,
      unreadConversationsCount: unreadConversations
    };
  }, [conversations, user?.id]);

  // Onglets de base
  const baseTabs = [
    {
      name: 'Accueil',
      component: AccueilStack,
      title: 'Accueil',
      icon: (focused) => focused ? 'home' : 'home-outline',
    },
    {
      name: 'Recherche',
      component: RechercheStack,
      title: 'Recherche',
      icon: () => 'magnify',
    },
    {
      name: 'Publier',
      component: PublierStack,
      title: 'Publier',
      icon: (focused) => focused ? 'plus-circle' : 'plus-circle-outline',
    },
    {
      name: 'Messages',
      component: MessagesStack,
      title: 'Messages',
      icon: (focused) => focused ? 'chat' : 'chat-outline',
      hasUnread: true,
    },
    {
      name: 'Profil',
      component: ProfilStack,
      title: 'Profil',
      icon: (focused) => focused ? 'account' : 'account-outline',
    },
  ];


  // Stack pour la carte premium
  function CarteStack() {
    return (
      <Stack.Navigator>
        <Stack.Screen
          name="CarteMain"
          component={CartePremiumScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ServiceDetail"
          component={ServiceDetailScreen}
          options={{ headerShown: false }}
        />
      </Stack.Navigator>
    );
  }

  // Onglet Carte premium (toujours visible, mais verrouillé si non premium)
  // Onglet Carte premium (toujours visible, mais verrouillé si non premium)
  const [showPremiumModal, setShowPremiumModal] = React.useState(false);
  const navigation = require('@react-navigation/native').useNavigation ? require('@react-navigation/native').useNavigation() : null;
  const carteTab = {
    name: 'Carte',
    component: CarteStack,
    title: 'Carte',
    icon: (focused) => user && !user.isPremium ? 'lock' : (focused ? 'map-marker' : 'map-marker-outline'),
    tabBarButton: (tabProps) => {
      if (user && !user.isPremium) {
        return (
          <TouchableOpacity
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', opacity: 0.7 }}
            onPress={() => setShowPremiumModal(true)}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="lock" size={28} color={Colors.textMuted} />
            <Text style={{ fontSize: 10, color: Colors.textMuted }}>Carte</Text>
          </TouchableOpacity>
        );
      }
      return <View {...tabProps} />;
    },
  };

  // Insérer l'onglet Carte avant Profil pour tous
  let tabsToShow = [
    ...baseTabs.slice(0, 4),
    carteTab,
    baseTabs[4],
  ];

  return (
    <>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            const tab = tabsToShow.find(t => t.name === route.name);
            if (!tab) return <TabIcon iconName="help" size={size} color={color} />;
            if (tab.name === 'Messages') {
              return (
                <TabIcon 
                  iconName={tab.icon(focused)} 
                  size={size} 
                  color={color} 
                  hasUnreadMessages={hasUnreadMessages} 
                  unreadCount={unreadConversationsCount > 0 ? unreadConversationsCount : totalUnreadCount}
                />
              );
            }
            return <TabIcon iconName={tab.icon(focused)} size={size} color={color} />;
          },
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarStyle: {
            backgroundColor: Colors.surface,
            borderTopColor: Colors.border,
            borderTopWidth: 1,
            elevation: 8,
            shadowColor: Colors.cardShadow,
            shadowOffset: { width: 0, height: -3 },
            shadowOpacity: 0.1,
            shadowRadius: 3,
            paddingBottom: 5,
            height: 65,
            paddingHorizontal: 5,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '500',
            marginTop: -3
          },
          headerShown: false,
        })}
      >
        {tabsToShow.map(tab => (
          <Tab.Screen
            key={tab.name}
            name={tab.name}
            component={tab.component}
            options={{ title: tab.title }}
          />
        ))}
      </Tab.Navigator>
      {/* Modal pub premium */}
      {showPremiumModal && (
        <View style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.4)',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999
        }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 28, alignItems: 'center', maxWidth: 320 }}>
            <MaterialCommunityIcons name="star-circle" size={48} color={Colors.primary} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: 22, fontWeight: 'bold', color: Colors.primary, marginBottom: 8 }}>Carte Premium</Text>
            <Text style={{ fontSize: 16, color: '#444', textAlign: 'center', marginBottom: 18 }}>
              Cette fonctionnalité est réservée aux membres Premium.\n\nPassez Premium pour accéder à la carte, voir tous les services et profiter d'avantages exclusifs !
            </Text>
            <TouchableOpacity
              style={{ backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 32, marginBottom: 10 }}
              onPress={() => {
                setShowPremiumModal(false);
                if (navigation) {
                  navigation.navigate('Profil');
                }
              }}
              activeOpacity={0.85}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Passer Premium</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowPremiumModal(false)}>
              <Text style={{ color: Colors.textMuted, marginTop: 6 }}>Plus tard</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </>
  );
}

// ✅ STYLES
const styles = StyleSheet.create({
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: -8,
    right: -10,
    backgroundColor: '#e74c3c',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Colors.white,
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeNumber: {
    position: 'absolute',
    top: -10,
    right: -14,
    backgroundColor: '#e74c3c',
    minWidth: 22,
    height: 18,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.white,
    shadowColor: '#e74c3c',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 3,
    elevation: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: Colors.white,
    fontSize: 9,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});