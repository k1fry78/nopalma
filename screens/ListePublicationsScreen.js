
import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Alert, Text } from 'react-native';
import { Card, IconButton, Chip, Button } from 'react-native-paper';
import { useApp } from '../contexts/AppContextVille';
import { Colors } from '../constants/Theme';


export default function ListePublicationsScreen({ navigation }) {
  const { user, publications, deletePublication } = useApp();
  // Pagination state
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // Récupérer toutes les publications de l'utilisateur
  const myPublications = publications.filter(
    p => p.userId === user?.uid || p.userId === user?.id || p.userId === user?.email
  );

  // Pagination logic
  const totalPages = Math.ceil(myPublications.length / PAGE_SIZE) || 1;
  const paginatedPublications = myPublications.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDelete = (item) => {
    Alert.alert(
      '⚠️ Supprimer la publication',
      `Supprimer définitivement cette publication ?\n\n"${item.title}"\n\n⚠️ ATTENTION: Toutes les conversations, messages et avis liés à cette publication seront également supprimés de façon irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer tout', style: 'destructive', onPress: async () => {
            try {
              const result = await deletePublication(item.id);
              if (result?.success) {
                const conversationsDeleted = result.deletedConversations || 0;
                const reviewsDeleted = result.deletedReviews || 0;
                let message = 'La publication a été supprimée avec succès';
                
                if (conversationsDeleted > 0 || reviewsDeleted > 0) {
                  message += ' ainsi que ';
                  const details = [];
                  if (conversationsDeleted > 0) {
                    details.push(`${conversationsDeleted} conversation(s)`);
                  }
                  if (reviewsDeleted > 0) {
                    details.push(`${reviewsDeleted} avis`);
                  }
                  message += details.join(' et ') + ' liée(s)';
                }
                
                Alert.alert('✅ Supprimé', message);
              } else {
                Alert.alert('❌ Erreur', result?.error || 'Impossible de supprimer la publication');
              }
            } catch (error) {
              Alert.alert('❌ Erreur', 'Une erreur est survenue lors de la suppression');
              console.error('Erreur suppression:', error);
            }
          }
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Information sur la suppression automatique */}
      <View style={styles.infoCard}>
        <Text style={styles.infoText}>
          ℹ️ Vos publications sont automatiquement supprimées après 30 jours
        </Text>
      </View>
      
      <FlatList
        data={paginatedPublications}
        keyExtractor={item => item.id}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={5}
        initialNumToRender={10}
        updateCellsBatchingPeriod={50}
        ListEmptyComponent={<Text style={styles.empty}>Aucune publication trouvée.</Text>}
        renderItem={({ item }) => {
          // Date publication (supporte string ou Timestamp)
          let datePub = 'Date inconnue';
          let heurePub = '';
          if (item.createdAt) {
            try {
              let d = item.createdAt;
              if (typeof d === 'object' && d.seconds) d = new Date(d.seconds * 1000);
              else d = new Date(d);
              if (!isNaN(d)) {
                datePub = d.toLocaleDateString('fr-FR', { year: 'numeric', month: 'short', day: 'numeric' });
                heurePub = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
              }
            } catch {}
          }
          return (
            <Card style={[styles.card, item.isPremium && styles.premiumCard]}>
              <Card.Content style={{ flexDirection: 'row', alignItems: 'center', minHeight: 80 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, item.isPremium && styles.premiumTitle]}>{item.title}</Text>
                  <Text style={styles.category}>{item.category}</Text>
                  <Text style={styles.datePub}>Publié le {datePub}{heurePub ? ` à ${heurePub}` : ''}</Text>
                  {item.isPremium && (
                    <View style={styles.premiumBadge}>
                      <Text style={styles.premiumBadgeText}>✨ PREMIUM</Text>
                    </View>
                  )}
                </View>
                <Chip
                  style={[
                    styles.chip,
                    item.isPremium ? styles.premiumChip : { backgroundColor: '#2563eb', height: 30, paddingHorizontal: 8 }
                  ]}
                  textStyle={{ color: item.isPremium ? '#FFD700' : '#fff', fontWeight: 'bold', fontSize: 14 }}
                >
                  {item.isPremium ? 'Premium' : 'Publication'}
                </Chip>
                <IconButton icon="delete" iconColor="#dc2626" onPress={() => handleDelete(item)} />
              </Card.Content>
            </Card>
          );
        }}
      />
      {/* Pagination controls */}
      {myPublications.length > PAGE_SIZE && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 10 }}>
          <Button
            mode="outlined"
            onPress={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            style={{ marginHorizontal: 8 }}
          >
            Précédent
          </Button>
          <Text style={{ marginHorizontal: 8, fontWeight: 'bold' }}>Page {page} / {totalPages}</Text>
          <Button
            mode="outlined"
            onPress={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            style={{ marginHorizontal: 8 }}
          >
            Suivant
          </Button>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: 12,
  },
  card: {
    marginBottom: 14,
    backgroundColor: '#fff',
    borderRadius: 10,
    elevation: 2,
    minHeight: 90,
    paddingVertical: 6,
  },
  premiumCard: {
    borderColor: '#FFD700',
    borderWidth: 2,
    backgroundColor: '#FFFBEC',
  },
    premiumTitle: {
      color: '#FFD700',
    },
    premiumBadge: {
      marginTop: 4,
      alignSelf: 'flex-start',
      backgroundColor: '#FFD700',
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    premiumBadgeText: {
      color: '#fff',
      fontWeight: 'bold',
      fontSize: 12,
    },
    premiumChip: {
      backgroundColor: '#FFF9C4',
      borderColor: '#FFD700',
      borderWidth: 1,
      height: 30,
      paddingHorizontal: 8,
    },
  datePub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a202c',
  },
  type: {
    fontSize: 13,
    color: '#64748b',
  },
  category: {
    fontSize: 13,
    color: '#2563eb',
  },
  chip: {
    marginLeft: 8,
    height: 30,
    alignSelf: 'center',
    paddingHorizontal: 8,
  },
  empty: {
    textAlign: 'center',
    color: '#64748b',
    marginTop: 40,
    fontSize: 16,
  },
  infoCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  infoText: {
    fontSize: 14,
    color: '#0369a1',
    textAlign: 'center',
    fontWeight: '500',
  },
});
