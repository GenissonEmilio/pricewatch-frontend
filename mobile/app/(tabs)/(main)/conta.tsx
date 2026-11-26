import { PreviewScreen } from '@/components/PreviewScreen';

export default function ContaScreen() {
  return <PreviewScreen title="Minha conta" subtitle="Dados da conta e sessão." section="Perfil" message="Entre para consultar nome, e-mail e encerrar a sessão. Estes dados não são exibidos sem autenticação." destinations={[{ label: 'Entrar', href: '/login' }, { label: 'Criar conta', href: '/cadastro' }]} />;
}
