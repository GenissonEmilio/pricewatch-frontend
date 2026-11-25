import { StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';

export default function MonitoramentoScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Monitoramento</Text>

      <Text style={styles.description}>
        Acompanhe preços e receba alertas de ofertas.
      </Text>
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
