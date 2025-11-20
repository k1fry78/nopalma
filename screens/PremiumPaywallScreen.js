import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, Alert, StyleSheet, TouchableOpacity } from 'react-native';
import Purchases from 'react-native-purchases';
import { useApp } from '../contexts/AppContextVille';
import { Colors } from '../constants/Theme';

export default function PremiumPaywallScreen({ navigation }) {
  const { updateUserProfile } = useApp();
  const [offerings, setOfferings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOfferings();
  }, []);

  const loadOfferings = async () => {
    try {
      const result = await Purchases.getOfferings();
      setOfferings(result.current);
    } catch (e) {
      Alert.alert('Erreur', "Impossible de charger les offres premium");
    } finally {
      setLoading(false);
    }
  };

  const purchase = async (packageToPurchase) => {
    setLoading(true);
    try {
      const { customerInfo } = await Purchases.purchasePackage(packageToPurchase);
      if (customerInfo.entitlements.active['premium']) {
        await updateUserProfile({ isPremium: true });
        Alert.alert('Merci !', 'Votre abonnement Premium est activé.');
        navigation.goBack();
      } else {
        Alert.alert('Erreur', "L'abonnement n'a pas pu être activé.");
      }
    } catch (e) {
      Alert.alert('Erreur', e.message || 'Achat annulé ou échoué.');
    } finally {
      setLoading(false);
    }
  };

  const restore = async () => {
    setLoading(true);
    try {
      const customerInfo = await Purchases.restorePurchases();
      if (customerInfo.entitlements.active['premium']) {
        await updateUserProfile({ isPremium: true });
        Alert.alert('Succès', 'Abonnement Premium restauré !');
        navigation.goBack();
      } else {
        Alert.alert('Info', 'Aucun abonnement actif trouvé');
      }
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de restaurer les achats');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={{ marginTop: 16 }}>Chargement des offres...</Text>
      </View>
    );
  }

  if (!offerings) {
    return (
      <View style={styles.centered}>
        <Text>Aucune offre premium disponible pour le moment.</Text>
        <TouchableOpacity onPress={loadOfferings} style={styles.button}>
          <Text style={styles.buttonText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Passez Premium</Text>
      <Text style={styles.desc}>
        Profitez de tous les avantages Premium : visibilité accrue, priorité sur les publications, conversations illimitées, 5 publications actives, carte premium, etc.
      </Text>
      {offerings.availablePackages.map((pkg) => (
        <TouchableOpacity key={pkg.identifier} style={styles.button} onPress={() => purchase(pkg)}>
          <Text style={styles.buttonText}>{pkg.product.title} - {pkg.product.priceString}</Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity onPress={restore} style={[styles.button, { backgroundColor: Colors.success }]}>
        <Text style={styles.buttonText}>Restaurer mes achats</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.button, { backgroundColor: Colors.textSecondary }]}>
        <Text style={[styles.buttonText, { color: '#fff' }]}>Annuler</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 24,
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.primary,
    marginBottom: 16,
    textAlign: 'center',
  },
  desc: {
    fontSize: 16,
    color: Colors.textPrimary,
    marginBottom: 24,
    textAlign: 'center',
  },
  button: {
    backgroundColor: Colors.primary,
    padding: 16,
    borderRadius: 12,
    marginVertical: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
