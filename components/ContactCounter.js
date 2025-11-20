import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/Theme';

const ContactCounter = ({ contactsUsed = 0, isPremium = false, maxContacts = 3, onUpgrade }) => {
  // Ne pas afficher pour les comptes premium
  if (isPremium) return null;

  const percentage = (contactsUsed / maxContacts) * 100;
  
  // Couleur basée sur l'utilisation
  const getColor = () => {
    if (contactsUsed >= maxContacts) return '#FF5722'; // Rouge si limite atteinte
    if (contactsUsed >= 1) return '#FF9800'; // Orange si proche de la limite
    return Colors.primary; // Bleu par défaut
  };

  const getIcon = () => {
    if (contactsUsed >= maxContacts) return 'account-cancel';
    return 'account-check';
  };

  return (
    <TouchableOpacity 
      style={[styles.container, { borderColor: getColor() }]} 
      onPress={onUpgrade}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <MaterialCommunityIcons 
          name={getIcon()} 
          size={16} 
          color={getColor()} 
        />
        <Text style={[styles.text, { color: getColor() }]}>
          {contactsUsed}/{maxContacts} contacts
        </Text>
        {contactsUsed >= maxContacts && (
          <MaterialCommunityIcons 
            name="arrow-up" 
            size={14} 
            color={getColor()} 
          />
        )}
      </View>
      
      {/* Barre de progression discrète */}
      <View style={styles.progressContainer}>
        <View 
          style={[
            styles.progressBar, 
            { 
              width: `${percentage}%`,
              backgroundColor: getColor()
            }
          ]} 
        />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginVertical: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
    marginRight: 4,
  },
  progressContainer: {
    height: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 1.5,
    marginTop: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 1.5,
  },
});

export default ContactCounter;