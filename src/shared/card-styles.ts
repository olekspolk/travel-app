import { PlatformColor, StyleSheet } from 'react-native';

/** The shape every card has, loaded or not. */
export const cardStyles = StyleSheet.create({
  shape: {
    padding: 16,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
  },
});
