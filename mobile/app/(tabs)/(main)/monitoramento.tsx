import { PreviewScreen, PreviewTag } from '@/components/PreviewScreen';

export default function MonitoramentoScreen() {
  return <PreviewScreen title="Monitoramento" subtitle="Acompanhe alertas e a última observação de preço." section="Seus alertas" message="Entre na sua conta para consultar alertas. Nenhum preço é mostrado sem consulta à API." destinations={[{ label: 'Entrar na conta', href: '/login' }, { label: 'Ver notificações', href: '/notificacoes' }, { label: 'Novo alerta', href: '/alerta' }]}>
    <PreviewTag>Atualização periódica</PreviewTag>
  </PreviewScreen>;
}
