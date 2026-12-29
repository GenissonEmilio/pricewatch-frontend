import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppText, illustrations, uiColors } from '@/components/ui';

import type { ServerStatus } from './waitForServer';

const texts = {
  starting: {
    title: 'Iniciando o servidor',
    message: 'Ele descansa quando ninguém está usando e costuma levar de 1 a 2 minutos para voltar. O app continua sozinho assim que ele responder.',
  },
  offline: {
    title: 'Ainda sem resposta',
    message: 'O servidor pode estar iniciando, o que leva de 1 a 2 minutos. Confira também a internet do celular. O app continua tentando.',
  },
  failed: {
    title: 'O servidor não respondeu',
    message: 'Confira a internet do celular e tente de novo.',
  },
};

function WaitingTime() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  const minutes = Math.floor(seconds / 60);
  const time = `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  return <View style={styles.waiting}>
    <ActivityIndicator color={uiColors.accent} size="large" accessibilityLabel="Carregando" />
    <AppText variant="caption">Tempo de espera: {time}</AppText>
  </View>;
}

type ServerWaitScreenProps = { status: ServerStatus; onRetry: () => void };

export function ServerWaitScreen({ status, onRetry }: ServerWaitScreenProps) {
  const failed = status === 'failed';
  const { title, message } = texts[status === 'failed' || status === 'offline' ? status : 'starting'];

  return <SafeAreaView style={styles.screen}>
    <View style={styles.content}>
      <Image source={illustrations.bag} style={styles.image} accessible={false} />
      <View style={styles.texts} accessibilityLiveRegion="polite">
        <AppText variant="title" accessibilityRole="header" style={styles.centered}>{title}</AppText>
        <AppText color={uiColors.muted} style={styles.centered}>{message}</AppText>
      </View>
      <View collapsable={false} style={styles.action}>
        {failed
          ? <AppButton label="Tentar de novo" icon="refresh" onPress={onRetry} />
          : <WaitingTime />}
      </View>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 28, width: '100%', maxWidth: 440, alignSelf: 'center' },
  image: { width: 190, height: 190 },
  texts: { gap: 8 },
  centered: { textAlign: 'center' },
  action: { alignSelf: 'stretch', minHeight: 76, justifyContent: 'center' },
  waiting: { alignItems: 'center', gap: 12 },
});
