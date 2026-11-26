import { PreviewField, PreviewScreen } from '@/components/PreviewScreen';

export default function LoginScreen() {
  return <PreviewScreen title="Entrar" subtitle="Acesse seus alertas e notificações." section="Sua conta" message="A autenticação real e a restauração da sessão serão implementadas na FE-007." destinations={[{ label: 'Criar conta', href: '/cadastro' }, { label: 'Explorar catálogo', href: '/catalogo' }]}>
    <PreviewField label="E-mail" placeholder="seu@email.com" /><PreviewField label="Senha" placeholder="Sua senha" />
  </PreviewScreen>;
}
