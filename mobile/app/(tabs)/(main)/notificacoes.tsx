import { PreviewScreen } from '@/components/PreviewScreen';

export default function NotificacoesScreen() {
  return <PreviewScreen title="Notificações" subtitle="Alertas de preço com data e loja de origem." section="Sua atividade" message="Entre na conta para ver notificações persistidas. A leitura será implementada na FE-011." destinations={[{ label: 'Entrar na conta', href: '/login' }, { label: 'Ver monitoramento', href: '/monitoramento' }]} />;
}
