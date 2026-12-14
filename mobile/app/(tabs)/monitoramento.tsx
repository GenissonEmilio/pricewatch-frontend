import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';

import { apiClient } from '@/api/app-client';
import { Text, View } from '@/components/Themed';
import { AppButton } from '@/components/ui';

export default function MonitoramentoScreen() {
  const [hasSession, setHasSession] = useState(() => Boolean(apiClient?.getSession()));

  useFocusEffect(useCallback(() => {
    setHasSession(Boolean(apiClient?.getSession()));
  }, []));

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Monitoramento</Text>

      <Text style={styles.description}>
        Acompanhe preços e receba alertas de ofertas.
      </Text>

      <Link href="/cadastro" asChild>
        <AppButton label="Criar conta" style={styles.action} />
      </Link>

      <Link href={hasSession ? '/conta' : '/login'} asChild>
        <AppButton label={hasSession ? 'Minha conta' : 'Entrar'} style={styles.action} />
      </Link>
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
  action: { marginTop: 16 },
  description: {
    fontSize: 16,
    textAlign: 'center',
  },
});