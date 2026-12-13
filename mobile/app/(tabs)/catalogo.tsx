import { useEffect, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet } from 'react-native';

import { apiClient, isMockApi, simulateNextApiFailure } from '@/api/app-client';
import { Text, View } from '@/components/Themed';
import { apiConfig } from '@/config/api';
import { ContractDemo } from '@/components/ContractDemo';

export default function CatalogoScreen() {
  const [message, setMessage] = useState('Consulte a API de teste.');
  const [loading, setLoading] = useState(false);
  const activeRequest = useRef<AbortController | undefined>(undefined);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function checkHealth(simulateFailure = false) {
    if (!apiClient || activeRequest.current) return;

    const controller = new AbortController();
    activeRequest.current = controller;

    if (simulateFailure) simulateNextApiFailure();

    setLoading(true);
    setMessage('Consultando…');

    try {
      await apiClient.getHealth(controller.signal);
      if (!controller.signal.aborted) setMessage('API de teste respondeu com sucesso.');
    } catch {
      if (!controller.signal.aborted) {
        setMessage('Falha ao consultar a API de teste. Tente novamente.');
      }
    } finally {
      activeRequest.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Catálogo</Text>

      <Text style={styles.description}>
        Encontre produtos e consulte ofertas.
      </Text>

      {!isMockApi && apiConfig.status === 'invalid' && (
        <Text accessibilityRole="alert">A URL da API é inválida.</Text>
      )}

      {isMockApi && (
        <View style={styles.demo}>
          <Text accessibilityRole="header">API simulada</Text>
          <Text accessibilityLiveRegion="polite">{message}</Text>
          <Button title="Consultar API" disabled={loading} onPress={() => void checkHealth()} />
          <Button title="Simular falha" disabled={loading} onPress={() => void checkHealth(true)} />
        </View>
      )}
      {isMockApi && <ContractDemo />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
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
  demo: {
    alignSelf: 'stretch',
    paddingTop: 24,
    gap: 8,
  },
});
