// 🎨 SYSTÈME DE COULEURS HARMONIEUX BASÉ SUR L'ICÔNE
// Inspiré des couleurs naturelles : marron, beige, tons terre

export const Colors = {
  // ===== COULEURS PRINCIPALES =====
  primary: '#8B4513',           // Marron chocolat (couleur principale de l'icône)
  primaryLight: '#D2B48C',      // Tan (couleur secondaire harmonieuse)
  primaryDark: '#654321',       // Marron foncé pour les accents
  
  // ===== COULEURS SECONDAIRES =====
  secondary: '#F5DEB3',         // Wheat (beige doré)
  secondaryLight: '#FAEBD7',    // Blanc antique (fond doux)
  secondaryDark: '#DEB887',     // Burlywood (bordures)
  
  // ===== COULEURS FONCTIONNELLES =====
  success: '#8FBC8F',           // Vert naturel (Dark Sea Green)
  successDark: '#228B22',       // Forest Green
  warning: '#DAA520',           // Goldenrod
  error: '#CD853F',             // Peru (ton terre pour erreurs)
  info: '#5F9EA0',              // Cadet Blue (bleu-vert naturel)
  
  // ===== COULEURS NEUTRES =====
  background: '#FAF0E6',        // Linen (fond principal très doux)
  surface: '#FAEBD7',           // Blanc antique (cartes/surfaces)
  surfaceElevated: '#F5DEB3',   // Wheat (éléments élevés)
  
  // ===== COULEURS TEXTE =====
  textPrimary: '#8B4513',       // Marron foncé (texte principal)
  textSecondary: '#A0522D',     // Sienna (texte secondaire)
  textLight: '#D2B48C',         // Tan (texte sur fond sombre)
  textMuted: '#BC8F8F',         // Rosy Brown (texte désactivé)
  white: '#FFFFFF',             // Blanc pur
  
  // ===== COULEURS SPÉCIALISÉES =====
  premium: '#DAA520',           // Goldenrod (badges premium)
  online: '#8FBC8F',            // Vert naturel (statut en ligne)
  offline: '#BC8F8F',           // Rosy Brown (hors ligne)
  
  // ===== COULEURS UTILITAIRES =====
  border: '#DEB887',            // Burlywood (bordures douces)
  lightGray: '#F5F5DC',         // Beige (fond alternatif)
  shadow: '#8B4513',            // Marron pour ombres
  
  // ===== TRANSPARENCES =====
  overlay: 'rgba(139, 69, 19, 0.1)',        // Marron transparent
  cardShadow: 'rgba(139, 69, 19, 0.15)',    // Ombre des cartes
  headerShadow: 'rgba(139, 69, 19, 0.2)',   // Ombre des headers
};

// 🌟 PALETTE DE COULEURS POUR CATÉGORIES
export const CategoryColors = {
  'Ménage': '#8FBC8F',          // Vert naturel
  'Cuisine': '#DAA520',         // Goldenrod
  'Jardinage': '#228B22',       // Forest Green
  'Bricolage': '#CD853F',       // Peru
  'Garde d\'enfants': '#F0E68C', // Khaki
  'Petits travaux': '#D2B48C',  // Tan
  'Courses': '#DDA0DD',         // Plum
  'Transport': '#5F9EA0',       // Cadet Blue
  'Autre': '#BC8F8F',           // Rosy Brown
};

// 📐 ESPACEMENTS COHÉRENTS
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// 🔤 TYPOGRAPHIE
export const Typography = {
  h1: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  h2: {
    fontSize: 24,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  body: {
    fontSize: 16,
    color: Colors.textPrimary,
  },
  caption: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  small: {
    fontSize: 12,
    color: Colors.textMuted,
  },
};

// 🎨 STYLES COMMUNS
export const CommonStyles = {
  shadow: {
    elevation: 4,
    shadowColor: Colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: Spacing.lg,
  },
  header: {
    backgroundColor: Colors.primary,
    paddingTop: 44,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
  },
  button: {
    borderRadius: 12,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  input: {
    backgroundColor: Colors.secondaryLight,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.secondaryDark,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
};

export default {
  Colors,
  CategoryColors,
  Spacing,
  Typography,
  CommonStyles,
};