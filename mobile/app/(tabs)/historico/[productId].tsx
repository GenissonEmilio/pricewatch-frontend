import { useLocalSearchParams } from 'expo-router';

import { PreviewScreen, PreviewTag } from '@/components/PreviewScreen';

export default function HistoricoScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const validId = typeof productId === 'string' && productId.trim().length > 0;
  return <PreviewScreen title="Histórico" subtitle="Capturas datadas por oferta e loja." section="Evolução dos preços" message={validId ? 'As capturas reais deste produto serão consultadas na FE-015. Sem dados, nenhuma curva será criada.' : 'Produto não identificado. Selecione um produto no catálogo.'} destinations={validId ? [{ label: 'Voltar ao produto', href: { pathname: '/produto/[productId]', params: { productId } } }] : [{ label: 'Voltar ao catálogo', href: '/catalogo' }]}>
    <PreviewTag>30 dias</PreviewTag><PreviewTag>60 dias</PreviewTag><PreviewTag>90 dias</PreviewTag>
  </PreviewScreen>;
}
