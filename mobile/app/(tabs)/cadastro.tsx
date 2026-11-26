import { PreviewField, PreviewScreen } from '@/components/PreviewScreen';

export default function CadastroScreen() {
  return <PreviewScreen title="Criar conta" subtitle="Comece a monitorar produtos." section="Seus dados" message="O cadastro real e sua validação serão implementados na FE-006." destinations={[{ label: 'Já tenho conta', href: '/login' }]}>
    <PreviewField label="Nome" placeholder="Seu nome" /><PreviewField label="E-mail" placeholder="seu@email.com" /><PreviewField label="Senha" placeholder="Crie uma senha" />
  </PreviewScreen>;
}
