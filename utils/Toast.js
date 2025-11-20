// utils/Toast.js
import { Alert, Platform } from 'react-native';

export const showToast = (message, type = 'info') => {
  const title = type === 'success' ? '✅ Succès' : 
                type === 'error' ? '❌ Erreur' : 
                type === 'warning' ? '⚠️ Attention' : 'ℹ️ Information';
  
  Alert.alert(title, message);
};

export const showConfirm = (title, message, onConfirm) => {
  Alert.alert(
    title,
    message,
    [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Confirmer', onPress: onConfirm }
    ]
  );
};