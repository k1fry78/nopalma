# 💳 INTÉGRATION PAIEMENT PREMIUM - GUIDE

## 🎯 Objectif
Permettre aux utilisateurs de souscrire à l'abonnement Premium (mensuel ou annuel) via paiement in-app.

## 📦 Options d'Implémentation

### Option 1: RevenueCat (RECOMMANDÉ) ⭐
**Avantages:**
- Gère iOS + Android avec une seule API
- Dashboard analytics inclus
- Webhooks pour synchronisation Firebase
- Essai gratuit géré automatiquement
- Restoration d'achats cross-platform

**Installation:**
```bash
npm install react-native-purchases
```

**Configuration:**
1. Créer compte RevenueCat: https://app.revenuecat.com
2. Configurer App Store Connect (iOS)
3. Configurer Google Play Console (Android)
4. Obtenir API keys RevenueCat

**Code d'exemple:**
```javascript
import Purchases from 'react-native-purchases';

// Initialisation (dans App.js)
await Purchases.configure({
  apiKey: Platform.OS === 'ios' 
    ? 'YOUR_IOS_API_KEY' 
    : 'YOUR_ANDROID_API_KEY',
  appUserID: user.id // Firebase UID
});

// Récupérer les offres
const offerings = await Purchases.getOfferings();
const monthlyPackage = offerings.current.monthly;
const yearlyPackage = offerings.current.annual;

// Acheter
const {customerInfo} = await Purchases.purchasePackage(monthlyPackage);

// Vérifier statut Premium
const isPremium = customerInfo.entitlements.active['premium'] !== undefined;

// Restore purchases
const customerInfo = await Purchases.restorePurchases();
```

---

### Option 2: Stripe + Expo In-App Purchases
**Avantages:**
- Contrôle total du backend
- Webhooks custom
- Flexibilité paiements

**Installation:**
```bash
npm install @stripe/stripe-react-native
npx expo install expo-in-app-purchases
```

**Moins recommandé car:**
- Plus complexe (backend requis)
- Gestion iOS/Android séparée
- Pas de dashboard analytics

---

## 🏗️ Architecture Recommandée (RevenueCat)

### 1. Packages à Créer
- **Premium Mensuel:** 2 000 FCFA/mois (~3.30 USD)
- **Premium Annuel:** 20 000 FCFA/an (~33 USD) - 17% économie

### 2. Entitlements
- `premium`: Accès complet features Premium

### 3. Features Premium
✅ Déjà implémenté dans l'app:
- 5 publications max (vs 2 gratuit)
- Conversations illimitées (vs 5/semaine gratuit)
- Carte avec géolocalisation avancée
- Badge "Premium" visible
- Priorité affichage recherche (à implémenter)
- Support prioritaire (à implémenter)

### 4. Webhook RevenueCat → Firebase
**Endpoint à créer:** Firebase Cloud Function

```javascript
// functions/index.js
exports.handleRevenueCatWebhook = functions.https.onRequest(async (req, res) => {
  const event = req.body;
  
  if (event.type === 'INITIAL_PURCHASE' || event.type === 'RENEWAL') {
    const userId = event.app_user_id; // Firebase UID
    await admin.firestore().collection('users').doc(userId).update({
      isPremium: true,
      premiumSince: admin.firestore.FieldValue.serverTimestamp(),
      premiumType: event.product_id // 'monthly' ou 'annual'
    });
  }
  
  if (event.type === 'CANCELLATION' || event.type === 'EXPIRATION') {
    const userId = event.app_user_id;
    await admin.firestore().collection('users').doc(userId).update({
      isPremium: false,
      premiumExpired: admin.firestore.FieldValue.serverTimestamp()
    });
  }
  
  res.sendStatus(200);
});
```

---

## 🎨 UI à Créer

### 1. Écran Pricing (déjà ProfilScreen avec modal)
Améliorer avec:
- Comparaison features Free vs Premium
- Témoignages utilisateurs
- FAQ

### 2. Écran Paywall (nouveau)
Créer `PremiumPaywallScreen.js`:
```javascript
import Purchases from 'react-native-purchases';

export default function PremiumPaywallScreen({ navigation }) {
  const [offerings, setOfferings] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadOfferings();
  }, []);

  const loadOfferings = async () => {
    const offerings = await Purchases.getOfferings();
    setOfferings(offerings.current);
  };

  const purchase = async (packageToPurchase) => {
    setLoading(true);
    try {
      const {customerInfo} = await Purchases.purchasePackage(packageToPurchase);
      
      if (customerInfo.entitlements.active['premium']) {
        // Mettre à jour contexte local
        await updateUserPremiumStatus(true);
        Alert.alert('Félicitations !', 'Vous êtes maintenant Premium !');
        navigation.goBack();
      }
    } catch (error) {
      if (!error.userCancelled) {
        Alert.alert('Erreur', 'Impossible de finaliser le paiement');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView>
      <View style={styles.pricing}>
        {/* Mensuel */}
        <Card onPress={() => purchase(offerings?.monthly)}>
          <Text>Mensuel</Text>
          <Text>2 000 FCFA/mois</Text>
        </Card>

        {/* Annuel */}
        <Card onPress={() => purchase(offerings?.annual)}>
          <Badge>-17%</Badge>
          <Text>Annuel</Text>
          <Text>20 000 FCFA/an</Text>
        </Card>
      </View>

      <Button onPress={restore}>Restaurer mes achats</Button>
    </ScrollView>
  );
}
```

### 3. Banner Premium (déjà PremiumPromoCompact)
✅ Déjà implémenté - affiche badge et bouton "Devenir Premium"

---

## 🔐 Sécurité

### Vérification côté serveur OBLIGATOIRE
❌ **NE JAMAIS faire confiance au client pour isPremium**

```javascript
// ❌ MAUVAIS (facile à hack)
if (user.isPremium) {
  // autoriser feature
}

// ✅ BON (vérifié serveur)
const customerInfo = await Purchases.getCustomerInfo();
if (customerInfo.entitlements.active['premium']) {
  // autoriser feature
}
```

### Firestore Rules avec Validation Premium
```javascript
// firestore.rules
match /publications/{pubId} {
  allow create: if request.auth != null
    && request.resource.data.userId == request.auth.uid
    && validatePublicationLimit(request.auth.uid);
}

function validatePublicationLimit(userId) {
  let userDoc = get(/databases/$(database)/documents/users/$(userId));
  let isPremium = userDoc.data.isPremium == true;
  let totalPubs = userDoc.data.totalPublications;
  
  // Premium: max 5, Gratuit: max 2
  return isPremium ? totalPubs < 5 : totalPubs < 2;
}
```

---

## 📱 App Store Configuration

### iOS (App Store Connect)
1. Créer In-App Purchases:
   - Type: Auto-Renewable Subscription
   - Product ID: `premium_monthly`, `premium_annual`
   - Prix: Tier correspondant à 2000 FCFA et 20000 FCFA
   - Subscription Group: "Premium"

2. Configurer Free Trial (optionnel):
   - 7 jours gratuits pour nouveaux utilisateurs

### Android (Google Play Console)
1. Créer Subscriptions:
   - Product ID: `premium_monthly`, `premium_annual`
   - Prix: 2000 XOF (FCFA), 20000 XOF
   - Billing Period: 1 mois / 1 an

2. Configurer Free Trial (optionnel):
   - 7 jours gratuits

---

## 🧪 Tests

### Test en Sandbox (iOS)
1. Créer compte Sandbox dans App Store Connect
2. Se connecter avec compte Sandbox sur iPhone
3. Tester achats (gratuit en sandbox)

### Test avec Google Play (Android)
1. Ajouter compte Google comme testeur dans Play Console
2. Rejoindre track de test interne
3. Tester achats (gratuit pour testeurs)

### Test RevenueCat
```javascript
// Activer debug mode
Purchases.setDebugLogsEnabled(true);

// Simuler achat
await Purchases.purchasePackage(package);
```

---

## 📊 Analytics à Tracker

### Métriques Clés
- Taux conversion Free → Premium
- MRR (Monthly Recurring Revenue)
- Churn rate (annulations)
- LTV (Lifetime Value)
- Essais gratuits → Conversions payantes

### Dashboard RevenueCat
Tous ces KPIs disponibles automatiquement

---

## ⚠️ Points d'Attention

### 1. Restoration d'Achats
**OBLIGATOIRE par Apple/Google:**
- Bouton "Restaurer mes achats" visible
- Restauration cross-device

```javascript
const restore = async () => {
  try {
    const customerInfo = await Purchases.restorePurchases();
    if (customerInfo.entitlements.active['premium']) {
      await updateUserPremiumStatus(true);
      Alert.alert('Succès', 'Abonnement Premium restauré !');
    } else {
      Alert.alert('Info', 'Aucun abonnement actif trouvé');
    }
  } catch (error) {
    Alert.alert('Erreur', 'Impossible de restaurer les achats');
  }
};
```

### 2. Gestion Annulations
- Webhook RevenueCat gère automatiquement
- Mise à jour `isPremium: false` dans Firestore
- Envoyer email notification

### 3. Essai Gratuit
- Apple exige mention claire "7 jours gratuits puis 2000 FCFA/mois"
- Annulation possible pendant essai
- Pas de charge si annulé avant fin essai

### 4. TVA / Taxes
- Apple/Google gèrent automatiquement
- Prix affichés TTC (toutes taxes comprises)

---

## 🚀 Plan d'Implémentation (3 jours)

### Jour 1: Setup RevenueCat
- [ ] Créer compte RevenueCat
- [ ] Configurer produits iOS (App Store Connect)
- [ ] Configurer produits Android (Play Console)
- [ ] Installer npm packages
- [ ] Initialiser Purchases dans App.js

### Jour 2: UI & Logic
- [ ] Créer PremiumPaywallScreen.js
- [ ] Ajouter boutons "Devenir Premium" partout
- [ ] Implémenter purchase() function
- [ ] Implémenter restore() function
- [ ] Tester en Sandbox iOS
- [ ] Tester avec Google Play testeurs

### Jour 3: Backend & Tests
- [ ] Créer webhook Firebase Function
- [ ] Configurer webhook URL dans RevenueCat
- [ ] Tester webhook avec test events
- [ ] Vérifier synchronisation Firestore
- [ ] Tests end-to-end complets
- [ ] Documentation utilisateur

---

## 💰 Coûts

### RevenueCat Pricing
- **Gratuit jusqu'à 10,000 USD MRR** ✅ Parfait pour lancement
- Ensuite: 1% du revenu (très compétitif)

### Alternative
- Gérer soi-même: Gratuit mais **beaucoup** plus complexe

---

## 📚 Ressources

### Documentation
- RevenueCat: https://docs.revenuecat.com/docs/reactnative
- Apple In-App Purchase: https://developer.apple.com/in-app-purchase/
- Google Play Billing: https://developer.android.com/google/play/billing

### Tutoriels
- RevenueCat React Native: https://www.revenuecat.com/blog/engineering/react-native-in-app-purchase/

---

## ✅ Checklist Finale

Avant soumission App Store:
- [ ] Produits créés iOS (App Store Connect)
- [ ] Produits créés Android (Play Console)  
- [ ] RevenueCat configuré et testé
- [ ] Webhook Firebase déployé
- [ ] Tests achats Sandbox iOS ✅
- [ ] Tests achats Google Play testeurs ✅
- [ ] Bouton "Restaurer achats" présent
- [ ] Mentions légales (prix, renouvellement auto, annulation)
- [ ] Privacy Policy mentionne paiements
- [ ] Screenshots montrent features Premium

---

**Estimation temps total: 2-3 jours**  
**Difficulté: Moyenne**  
**ROI: Élevé** (source revenue récurrente)
