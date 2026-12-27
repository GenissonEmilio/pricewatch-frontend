import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { ListRow } from '@/components/ui';

import { linkPushDevice, type PushLink } from './push-device';

type RowState = PushLink | { status: 'checking' };

function describe(state: RowState) {
  switch (state.status) {
    case 'checking': return 'Conferindo…';
    case 'active': return 'Ativados. Este celular recebe os alertas de preço.';
    case 'off': return 'Toque para receber os alertas de preço neste celular.';
    case 'blocked': return 'Bloqueados pelo celular. Toque para abrir os ajustes.';
    case 'error': return state.message;
  }
}

/** Linha de Minha conta que mostra e ativa os avisos no celular. */
export function PushRow({ disabled }: { disabled: boolean }) {
  const [state, setState] = useState<RowState>({ status: 'checking' });
  const lastRequest = useRef(0);

  const link = useCallback(async (askPermission: boolean) => {
    const request = ++lastRequest.current;
    const result = await linkPushDevice(askPermission);
    // Ignora a resposta se a tela saiu de foco ou se há um pedido mais novo.
    if (request === lastRequest.current) setState(result);
  }, []);

  useFocusEffect(useCallback(() => {
    void link(false);
    return () => { lastRequest.current += 1; };
  }, [link]));

  // Ao voltar dos ajustes do celular, a permissão pode ter mudado.
  const blocked = state.status === 'blocked';
  useEffect(() => {
    if (!blocked) return;
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void link(false);
    });
    return () => subscription.remove();
  }, [blocked, link]);

  function press() {
    if (state.status === 'active' || blocked) {
      void Linking.openSettings();
      return;
    }
    setState({ status: 'checking' });
    void link(true);
  }

  return <ListRow
    icon="alert"
    title="Avisos no celular"
    subtitle={describe(state)}
    disabled={disabled || state.status === 'checking'}
    onPress={press}
  />;
}
