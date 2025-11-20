import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Colors } from '../constants/Theme';

const AppIcon = ({ 
  size = 56, 
  variant = 'default', // 'default', 'simple', 'shadow'
  showText = false, 
  textSize = 16,
  iconColor = Colors.white,
  backgroundColor = 'transparent',
  style = {},
  colors = ['#8B4513', '#D2B48C'] // Pour variant simple
}) => {
  // Variant simple (emoji-based)
  if (variant === 'simple') {
    return (
      <View style={[{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors[1],
        borderWidth: 3,
        borderColor: colors[0],
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
      }, style]}>
        <Text style={{ fontSize: size * 0.6, textAlign: 'center' }}>👤</Text>
        
        {/* Badge communauté */}
        <View style={{
          position: 'absolute',
          bottom: size * 0.05,
          right: size * 0.05,
          width: size * 0.25,
          height: size * 0.25,
          borderRadius: size * 0.125,
          backgroundColor: '#2ecc71',
          justifyContent: 'center',
          alignItems: 'center',
          borderWidth: 2,
          borderColor: '#ffffff',
        }}>
          <Text style={{ fontSize: size * 0.12, color: '#ffffff' }}>🤝</Text>
        </View>
      </View>
    );
  }

  // Variant default (image-based)
  return (
    <View style={[
      styles.container, 
      { backgroundColor, width: size + 16, height: size + 16 }, 
      variant === 'shadow' && styles.shadowStyle,
      style
    ]}>
      {/* Icône officielle de l'application */}
      <Image 
        source={require('../assets/app-icon.png')}
        style={[styles.icon, { width: size, height: size }]}
        resizeMode="contain"
      />
      
      {showText && (
        <Text style={[styles.appText, { fontSize: textSize, color: iconColor }]}>
          SolidaritéLocale
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 16,
  },
  shadowStyle: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.35,
    shadowRadius: 4.84,
    elevation: 8,
  },
  icon: {
    borderRadius: 16,
  },
  appText: {
    fontWeight: 'bold',
    marginTop: 4,
  },
});

export default AppIcon;