
import React, { useState, useEffect } from 'react';
import { deleteUser } from 'firebase/auth';
import { doc, deleteDoc, collection, query, where, getDocs, limit, startAfter } from 'firebase/firestore';
import { auth, db, COLLECTIONS } from '../firebase';

import { View, ScrollView, StyleSheet, Alert, Text, StatusBar, TouchableOpacity, Switch, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Card, Button, IconButton, Chip } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContextVille';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Spacing, Typography, CommonStyles } from '../constants/Theme';
import AppIcon from '../components/AppIcon';

// ✅ COMPOSANT D'AFFICHAGE DES ÉTOILES (readonly)
const StarDisplay = ({ rating, size = 16 }) => {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {'★'.repeat(fullStars).split('').map((star, index) => (
        <Text key={`full-${index}`} style={{ fontSize: size, color: '#FFD700' }}>★</Text>
      ))}
      {hasHalfStar && (
        <Text style={{ fontSize: size, color: '#FFD700' }}>☆</Text>
      )}
      {'☆'.repeat(emptyStars).split('').map((star, index) => (
        <Text key={`empty-${index}`} style={{ fontSize: size, color: '#E0E0E0' }}>☆</Text>
      ))}
    </View>
  );
};






export default function ProfilScreen({ navigation }) {
  // Hooks et logique déplacés ici
  const { user, logout, publications, updateUserProfile, deleteUserAccount, refreshPublications } = useApp();
  const [realRating, setRealRating] = useState({ moyenne: 0, nombreAvis: 0 });
  const [isLoadingRating, setIsLoadingRating] = useState(true);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');



  // Le bouton 'Devenir Premium' active le statut premium directement
  const handleBuyPremium = () => {
    Alert.alert(
      'Devenir Premium',
      "Êtes-vous sûr de vouloir activer le statut premium ?\n\nAvantages Premium :\n• Visibilité accrue\n• Priorité sur les nouvelles publications\n• Conversations illimitées\n• Jusqu'à 5 publications actives\n• Accès à la carte premium",
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Continuer',
          style: 'default',
          onPress: () => navigation.navigate('PremiumPaywall')
        }
      ]
    );
  };





  // Récupération des vrais avis depuis Firebase
  useEffect(() => {
    const fetchRealRatings = async () => {
      if (!user || !user.id) {
        setIsLoadingRating(false);
        return;
      }

      setIsLoadingRating(true);
      try {
        console.log('🔍 Récupération des avis pour:', user.id);
        const reviewsQuery = query(
          collection(db, 'reviews'),
          where('userId', '==', user.id)
        );
        const reviewsSnapshot = await getDocs(reviewsQuery);
        if (!reviewsSnapshot.empty) {
          const reviews = reviewsSnapshot.docs.map(doc => doc.data());
          const nombreAvis = reviews.length;
          if (nombreAvis > 0) {
            const totalRating = reviews.reduce((sum, review) => {
              return sum + (Number(review.rating) || 0);
            }, 0);
            const moyenne = totalRating / nombreAvis;
            setRealRating({ moyenne, nombreAvis });
            console.log('✅ Avis récupérés:', { moyenne, nombreAvis });
          } else {
            setRealRating({ moyenne: 0, nombreAvis: 0 });
          }
        } else {
          setRealRating({ moyenne: 0, nombreAvis: 0 });
          console.log('📭 Aucun avis trouvé');
        }
      } catch (error) {
        console.error('❌ Erreur récupération avis:', error);
        setRealRating({ moyenne: 0, nombreAvis: 0 });
      } finally {
        setIsLoadingRating(false);
      }
    };
    fetchRealRatings();
  }, [user]);

  // Infos utilisateur avec vraies données d'avis
  const userData = user ? {
    nom: user.nom || user.name || 'Utilisateur',
    email: user.email || 'Non renseigné',
    telephone: user.phone || user.telephone || 'Non renseigné',
    isPremium: Boolean(user && user.isPremium),
    totalPublications: publications?.filter(pub => pub.userId === user.id)?.length || 0,
    rating: realRating.moyenne,
    totalReviews: realRating.nombreAvis
  } : null;

  // Vérification après tous les hooks
  if (!user || !userData) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingTitle}>Chargement du profil...</Text>
          <Text style={styles.loadingText}>Veuillez patienter</Text>
        </View>
      </View>
    );
  }

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Êtes-vous sûr de vouloir vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Déconnexion', style: 'destructive', onPress: logout }
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      '⚠️ Supprimer le compte',
      'ATTENTION : Cette action est IRRÉVERSIBLE.\n\nTout sera définitivement supprimé :\n• Vos publications\n• Vos conversations\n• Vos avis\n• Votre compte\n\nÊtes-vous absolument sûr ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'SUPPRIMER',
          style: 'destructive',
          onPress: () => {
            setPassword('');
            setShowPasswordModal(true);
          }
        }
      ]
    );
  };

  const confirmDeleteWithPassword = async () => {
    if (!password || password.trim() === '') {
      Alert.alert('❌ Erreur', 'Le mot de passe est obligatoire pour supprimer le compte.');
      return;
    }

    setShowPasswordModal(false);

    try {
      const result = await deleteUserAccount(password.trim());
      if (result.success) {
        Alert.alert(
          '✅ Compte supprimé',
          'Votre compte a été supprimé définitivement.',
          [{ text: 'OK', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Login' }] }) }]
        );
      } else {
        let errorMsg = result.error || 'Impossible de supprimer le compte. Veuillez réessayer.';
        if (result.error && (result.error.includes('invalid-credential') || result.error.includes('Identifiants invalides'))) {
          errorMsg = result.error + '\n\nℹ️ Conseil: Si vous avez utilisé un mot de passe suggéré par iPhone, assurez-vous de copier exactement le même depuis vos trousseau iCloud.';
        }
        if (result.error && result.error.includes('wrong-password')) {
          Alert.alert('❌ Mot de passe incorrect', 'Le mot de passe saisi ne correspond pas à votre compte.\n\nℹ️ Si vous avez créé votre compte avec un mot de passe iPhone, utilisez le trousseau iCloud pour le retrouver.');
        } else if (result.error && result.error.includes('too-many-requests')) {
          Alert.alert('❌ Trop de tentatives', 'Trop de tentatives échouées. Veuillez réessayer plus tard.');
        } else {
          Alert.alert('❌ Erreur', errorMsg);
        }
      }
    } catch (error) {
      Alert.alert('❌ Erreur', 'Une erreur est survenue lors de la suppression.');
    }
    setPassword('');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      {/* Header simple */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation?.goBack?.()}
          >
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          
          <View style={styles.headerTitle}>
            <Text style={styles.headerTitleText}>Mon Profil</Text>
          </View>
          
          <View style={styles.headerIconContainer}>
            <AppIcon style={styles.headerIcon} />
          </View>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Informations profil simplifiées */}
        <View style={styles.profileCard}>
          <Text style={styles.userName}>{userData?.nom}</Text>
          <Text style={styles.userEmail}>{userData?.email}</Text>
          
          {userData?.isPremium && (
            <View style={styles.premiumBadge}>
              <Text style={styles.premiumText}>✨ PREMIUM</Text>
            </View>
          )}
        </View>

        {/* Statistiques rapides avec vraies données */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{userData?.totalPublications || 0}</Text>
            <Text style={styles.statLabel}>Publications</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {isLoadingRating ? '...' : (userData?.rating?.toFixed(1) || '0.0')}
            </Text>
            <Text style={styles.statLabel}>Note moyenne</Text>
            {!isLoadingRating && userData?.rating > 0 && (
              <View style={styles.starsContainer}>
                <StarDisplay rating={userData.rating} size={12} />
              </View>
            )}
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {isLoadingRating ? '...' : (userData?.totalReviews || 0)}
            </Text>
            <Text style={styles.statLabel}>Avis reçus</Text>
          </View>
        </View>

        {/* Actions principales */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => navigation.navigate('ListePublications')}
          >
            <Ionicons name="list" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>Mes publications</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => navigation.navigate('EditProfil')}
          >
            <Ionicons name="person" size={20} color={Colors.primary} />
            <Text style={styles.actionText}>Modifier profil</Text>
          </TouchableOpacity>
        </View>

        {/* Paramètres et actions */}
        <View style={styles.menuContainer}>
          <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('Support')}>
            <Ionicons name="help-circle" size={20} color={Colors.primary} />
            <Text style={styles.menuText}>Support & Aide</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} />
          </TouchableOpacity>
          
          {!userData?.isPremium && (
            <TouchableOpacity 
              style={[styles.menuItem, styles.premiumMenuItem]} 
              onPress={handleBuyPremium}
            >
              <Ionicons name="star" size={20} color="#FFD700" />
              <Text style={styles.premiumMenuText}>Devenir Premium</Text>
              <Ionicons name="chevron-forward" size={16} color="#FFD700" />
            </TouchableOpacity>
          )}
          
          <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
            <Ionicons name="log-out" size={20} color="#dc2626" />
            <Text style={[styles.menuText, {color: '#dc2626'}]}>Se déconnecter</Text>
            <Ionicons name="chevron-forward" size={16} color="#dc2626" />
          </TouchableOpacity>
          
        </View>

      </ScrollView>

      {/* Modal de confirmation par mot de passe avec gestion clavier */}
      <Modal
        visible={showPasswordModal}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setShowPasswordModal(false);
          setPassword('');
        }}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity 
            style={styles.modalOverlayTouchable}
            activeOpacity={1}
            onPress={() => {
              setShowPasswordModal(false);
              setPassword('');
            }}
          >
            <TouchableOpacity 
              activeOpacity={1}
              onPress={() => {}} // Empêche la fermeture en cliquant sur le modal
            >
              <View style={styles.passwordModalContent}>
                <View style={styles.passwordModalHeader}>
                  <Text style={styles.passwordModalTitle}>🔐 Confirmation requise</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setShowPasswordModal(false);
                      setPassword('');
                    }}
                    style={styles.passwordModalClose}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={24} color={Colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                
                <Text style={styles.passwordModalText}>
                  Pour des raisons de sécurité, veuillez saisir votre mot de passe pour confirmer la suppression définitive de votre compte :
                </Text>
                
                <TextInput
                  placeholder="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  style={styles.passwordInput}
                  secureTextEntry
                  placeholderTextColor={Colors.textSecondary}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={confirmDeleteWithPassword}
                  autoComplete="off"
                  autoCorrect={false}
                  importantForAutofill="no"
                  textContentType="none"
                />
                
                <View style={styles.passwordModalButtons}>
                  <TouchableOpacity
                    onPress={() => {
                      setShowPasswordModal(false);
                      setPassword('');
                    }}
                    style={styles.passwordCancelButton}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.passwordCancelButtonText}>Annuler</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={confirmDeleteWithPassword}
                    style={[
                      styles.passwordConfirmButton,
                      !password.trim() && styles.passwordConfirmButtonDisabled
                    ]}
                    disabled={!password.trim()}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.passwordConfirmButtonText}>
                      Supprimer définitivement
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>

          </TouchableOpacity>
        </KeyboardAvoidingView>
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
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitleText: {
    ...Typography.h3,
    color: "#ffffff",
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  
  // Profil card
  profileCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  userName: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  premiumBadge: {
    backgroundColor: '#FFD700',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  premiumText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
  },
  
  // Stats card
  statsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: Colors.border,
  },
  
  // Actions container
  actionsContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  actionText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  
  // Menu container
  menuContainer: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  menuText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  premiumMenuItem: {
    backgroundColor: '#FFF9E6',
  },
  premiumMenuText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#FFD700',
    fontWeight: '600',
  },
  
  // Styles pour les étoiles dans les statistiques
  starsContainer: {
    marginTop: 4,
    alignItems: 'center',
  },
  

  // Styles pour le modal de mot de passe avec gestion clavier
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalOverlayTouchable: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  passwordModalContent: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: Colors.border,
    maxHeight: '80%', // Limite la hauteur pour éviter que le modal soit coupé
  },
  passwordModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  passwordModalTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  passwordModalClose: {
    padding: 4,
  },
  passwordModalText: {
    ...Typography.body2,
    color: Colors.textSecondary,
    marginBottom: 20,
    lineHeight: 20,
  },
  passwordInput: {
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    ...Typography.body1,
    color: Colors.text,
  },
  passwordModalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  passwordCancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  passwordCancelButtonText: {
    ...Typography.button,
    color: Colors.textSecondary,
  },
  passwordConfirmButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#dc2626',
  },
  passwordConfirmButtonDisabled: {
    backgroundColor: Colors.textSecondary,
    opacity: 0.6,
  },
  passwordConfirmButtonText: {
    ...Typography.button,
    color: '#ffffff',
  },

});
