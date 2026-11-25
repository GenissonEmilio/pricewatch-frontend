import { StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { apiConfig } from '@/config/api';

export default function CatalogoScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Catálogo</Text>

      <Text style={styles.description}>
        Encontre produtos e consulte ofertas.
      </Text>

      {apiConfig.status === 'invalid' && (
        <Text accessibilityRole="alert">A URL da API é inválida.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
  },
});
