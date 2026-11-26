import { PreviewField, PreviewScreen } from '@/components/PreviewScreen';
import { AppButton } from '@/components/ui';

export default function AlertaScreen() {
  return <PreviewScreen title="Novo alerta" subtitle="Defina um alvo para um produto identificado." section="Produto e alvo" message="Escolha um produto real e entre na conta para criar o alerta. O formulário funcional pertence à FE-009." destinations={[{ label: 'Entrar na conta', href: '/login' }, { label: 'Escolher produto', href: '/catalogo' }]}>
    <PreviewField label="Preço alvo" placeholder="R$ 0,00" />
    <AppButton label="Criar alerta" disabled accessibilityHint="Disponível após a implementação da FE-009" />
  </PreviewScreen>;
}
