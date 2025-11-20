import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Modal, 
  ScrollView,
  Dimensions
} from 'react-native';
import { useApp } from '../contexts/AppContextVille';

const { width } = Dimensions.get('window');

export default function VillePerformanceMonitor() {
  const { performanceStats, publications, usersMap, isSearching, searchQuery } = useApp();
  const [showStats, setShowStats] = useState(false);
  const [memoryUsage, setMemoryUsage] = useState(0);
  const [updateCount, setUpdateCount] = useState(0);

  // Surveiller les performances en temps réel
  useEffect(() => {
    const interval = setInterval(() => {
      // Estimer l'usage mémoire (approximatif)
      const publicationsSize = JSON.stringify(publications).length;
      const usersSize = JSON.stringify(usersMap).length;
      const estimatedMemory = Math.round((publicationsSize + usersSize) / 1024); // KB
      
      setMemoryUsage(estimatedMemory);
      setUpdateCount(prev => prev + 1);
    }, 2000);

    return () => clearInterval(interval);
  }, [publications, usersMap]);

  // Calculer les stats en temps réel
  const getRealTimeStats = useCallback(() => {
    const stats = typeof performanceStats === 'function' ? performanceStats() : performanceStats || {};
    
    return {
      // Publications
      publicationsCount: publications?.length || 0,
      usersCount: Object.keys(usersMap || {}).length,
      currentPage: stats.currentPage || 0,
      
      // Performance
      memoryUsage,
      hitRate: stats.global?.globalHitRate || 0,
      avgResponseTime: stats.global?.avgResponseTime || 0,
      
      // Cache
      cacheStats: {
        publications: stats.publications || {},
        users: stats.users || {},
        search: stats.search || {}
      },
      
      // Recherche
      isSearching: isSearching || false,
      searchQuery: searchQuery || "",
      searchResultsCount: stats.searchResultsCount || 0,
      
      // Uptime
      uptime: stats.global?.uptime || 0
    };
  }, [performanceStats, publications, usersMap, memoryUsage, isSearching, searchQuery]);

  const stats = getRealTimeStats();

  // Déterminer l'état de performance
  const getPerformanceStatus = () => {
    if (stats.avgResponseTime > 2000) return { status: 'poor', color: '#e74c3c', emoji: '🔴' };
    if (stats.avgResponseTime > 1000) return { status: 'moderate', color: '#f39c12', emoji: '🟡' };
    if (stats.memoryUsage > 5000) return { status: 'memory_high', color: '#e67e22', emoji: '⚠️' };
    return { status: 'good', color: '#27ae60', emoji: '🟢' };
  };

  const perfStatus = getPerformanceStatus();

  // Formater la durée
  const formatDuration = (ms) => {
    if (!ms) return '0s';
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  return (
    <>
      {/* Bouton flottant avec indicateur de performance */}
      <TouchableOpacity
        style={[styles.statsButton, { backgroundColor: perfStatus.color }]}
        onPress={() => setShowStats(true)}
      >
        <Text style={styles.statsButtonText}>{perfStatus.emoji}</Text>
        <Text style={styles.statsButtonSubtext}>VILLE</Text>
      </TouchableOpacity>

      {/* Modal avec statistiques détaillées */}
      <Modal
        visible={showStats}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowStats(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              
              {/* Titre */}
              <View style={styles.titleContainer}>
                <Text style={styles.modalTitle}>🏙️ Performance Monitor - Usage Ville</Text>
                <Text style={styles.subtitle}>Optimisé pour 500-1000 utilisateurs</Text>
              </View>

              {/* Statut général */}
              <View style={[styles.section, { backgroundColor: perfStatus.color + '20' }]}>
                <Text style={styles.sectionTitle}>📊 Statut Général</Text>
                <Text style={styles.statusText}>
                  {perfStatus.emoji} {perfStatus.status === 'good' ? 'Performance Optimale' : 
                   perfStatus.status === 'moderate' ? 'Performance Modérée' : 
                   perfStatus.status === 'memory_high' ? 'Mémoire Élevée' : 'Performance Dégradée'}
                </Text>
                <Text style={styles.statText}>Uptime: {formatDuration(stats.uptime)}</Text>
                <Text style={styles.statText}>Mises à jour: {updateCount}</Text>
              </View>

              {/* Données chargées */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>📚 Données Chargées</Text>
                <Text style={styles.statText}>Publications: {stats.publicationsCount}</Text>
                <Text style={styles.statText}>Utilisateurs: {stats.usersCount}</Text>
                <Text style={styles.statText}>Page actuelle: {stats.currentPage + 1}</Text>
                <Text style={styles.statText}>Mémoire utilisée: ~{stats.memoryUsage} KB</Text>
              </View>

              {/* Performance réseau */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>⚡ Performance Réseau</Text>
                <Text style={styles.statText}>
                  Temps moyen: {stats.avgResponseTime ? `${Math.round(stats.avgResponseTime)}ms` : 'N/A'}
                </Text>
                <Text style={styles.statText}>Taux de cache: {stats.hitRate}%</Text>
                <Text style={[styles.statText, { 
                  color: stats.hitRate > 70 ? '#27ae60' : stats.hitRate > 50 ? '#f39c12' : '#e74c3c' 
                }]}>
                  {stats.hitRate > 70 ? '✅ Excellent' : stats.hitRate > 50 ? '⚠️ Moyen' : '❌ Faible'}
                </Text>
              </View>

              {/* Cache détaillé */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💾 Cache Multi-Niveaux</Text>
                
                {stats.cacheStats.publications && (
                  <View style={styles.subSection}>
                    <Text style={styles.subSectionTitle}>📚 Publications</Text>
                    <Text style={styles.statText}>Taille: {stats.cacheStats.publications.memorySize || 0}</Text>
                    <Text style={styles.statText}>
                      Hits/Misses: {stats.cacheStats.publications.hits || 0}/{stats.cacheStats.publications.misses || 0}
                    </Text>
                    <Text style={styles.statText}>
                      Efficacité: {stats.cacheStats.publications.hitRate || 0}%
                    </Text>
                  </View>
                )}

                {stats.cacheStats.users && (
                  <View style={styles.subSection}>
                    <Text style={styles.subSectionTitle}>👥 Utilisateurs</Text>
                    <Text style={styles.statText}>Taille: {stats.cacheStats.users.memorySize || 0}</Text>
                    <Text style={styles.statText}>
                      Hits/Misses: {stats.cacheStats.users.hits || 0}/{stats.cacheStats.users.misses || 0}
                    </Text>
                    <Text style={styles.statText}>
                      Efficacité: {stats.cacheStats.users.hitRate || 0}%
                    </Text>
                  </View>
                )}
              </View>

              {/* Recherche */}
              {(stats.isSearching || stats.searchQuery) && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>🔍 Recherche Active</Text>
                  <Text style={styles.statText}>
                    Requête: "{stats.searchQuery}"
                  </Text>
                  <Text style={styles.statText}>
                    Résultats: {stats.searchResultsCount}
                  </Text>
                  <Text style={styles.statText}>
                    État: {stats.isSearching ? '🔄 En cours...' : '✅ Terminée'}
                  </Text>
                </View>
              )}

              {/* Limites et seuils */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>⚠️ Seuils de Performance</Text>
                <View style={styles.progressContainer}>
                  <Text style={styles.progressLabel}>Publications (max 2000)</Text>
                  <View style={styles.progressBar}>
                    <View 
                      style={[
                        styles.progressFill, 
                        { 
                          width: `${Math.min((stats.publicationsCount / 2000) * 100, 100)}%`,
                          backgroundColor: stats.publicationsCount > 1500 ? '#e74c3c' : 
                                         stats.publicationsCount > 1000 ? '#f39c12' : '#27ae60'
                        }
                      ]} 
                    />
                  </View>
                  <Text style={styles.progressValue}>{stats.publicationsCount}/2000</Text>
                </View>
                
                <View style={styles.progressContainer}>
                  <Text style={styles.progressLabel}>Utilisateurs (max 1000)</Text>
                  <View style={styles.progressBar}>
                    <View 
                      style={[
                        styles.progressFill, 
                        { 
                          width: `${Math.min((stats.usersCount / 1000) * 100, 100)}%`,
                          backgroundColor: stats.usersCount > 750 ? '#e74c3c' : 
                                         stats.usersCount > 500 ? '#f39c12' : '#27ae60'
                        }
                      ]} 
                    />
                  </View>
                  <Text style={styles.progressValue}>{stats.usersCount}/1000</Text>
                </View>
                
                <View style={styles.progressContainer}>
                  <Text style={styles.progressLabel}>Mémoire (max 10MB)</Text>
                  <View style={styles.progressBar}>
                    <View 
                      style={[
                        styles.progressFill, 
                        { 
                          width: `${Math.min((stats.memoryUsage / 10240) * 100, 100)}%`, // 10MB = 10240KB
                          backgroundColor: stats.memoryUsage > 7680 ? '#e74c3c' : 
                                         stats.memoryUsage > 5120 ? '#f39c12' : '#27ae60'
                        }
                      ]} 
                    />
                  </View>
                  <Text style={styles.progressValue}>{stats.memoryUsage}/10240 KB</Text>
                </View>
              </View>

              {/* Recommandations */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>💡 Recommandations</Text>
                {stats.hitRate < 50 && (
                  <Text style={styles.recommendation}>
                    • Taux de cache faible - Connexion lente ?
                  </Text>
                )}
                {stats.memoryUsage > 5000 && (
                  <Text style={styles.recommendation}>
                    • Usage mémoire élevé - Fermer/rouvrir l'app
                  </Text>
                )}
                {stats.avgResponseTime > 1500 && (
                  <Text style={styles.recommendation}>
                    • Réponse lente - Vérifier connexion réseau
                  </Text>
                )}
                {stats.publicationsCount > 1500 && (
                  <Text style={styles.recommendation}>
                    • Beaucoup de données - Performance peut être impactée
                  </Text>
                )}
                {stats.hitRate >= 70 && stats.avgResponseTime < 1000 && (
                  <Text style={[styles.recommendation, { color: '#27ae60' }]}>
                    ✅ Performance optimale pour usage ville !
                  </Text>
                )}
              </View>

            </ScrollView>
            
            {/* Boutons */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.button, styles.closeButton]}
                onPress={() => setShowStats(false)}
              >
                <Text style={styles.buttonText}>Fermer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  statsButton: {
    position: 'absolute',
    top: 100,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    zIndex: 1000,
  },
  statsButtonText: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  statsButtonSubtext: {
    fontSize: 8,
    fontWeight: 'bold',
    color: 'white',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    margin: 20,
    borderRadius: 15,
    padding: 20,
    maxHeight: '85%',
    width: width * 0.9,
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 2,
    borderBottomColor: '#ecf0f1',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#2c3e50',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 12,
    color: '#7f8c8d',
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#3498db',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#2c3e50',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#2c3e50',
  },
  statText: {
    fontSize: 13,
    marginBottom: 4,
    color: '#34495e',
  },
  subSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ecf0f1',
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
    color: '#2c3e50',
  },
  progressContainer: {
    marginBottom: 15,
  },
  progressLabel: {
    fontSize: 12,
    color: '#2c3e50',
    marginBottom: 5,
    fontWeight: '500',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#ecf0f1',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 3,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressValue: {
    fontSize: 11,
    color: '#7f8c8d',
    textAlign: 'right',
  },
  recommendation: {
    fontSize: 12,
    color: '#e67e22',
    marginBottom: 3,
    lineHeight: 16,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#ecf0f1',
  },
  button: {
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  closeButton: {
    backgroundColor: '#3498db',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
});