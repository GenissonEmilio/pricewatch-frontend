import { useLocalSearchParams } from 'expo-router';

import { PreviewScreen, PreviewTag } from '@/components/PreviewScreen';

export default function ProdutoScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const validId = typeof productId === 'string' && productId.trim().length > 0;
  return <PreviewScreen title="Produto" subtitle="Compare ofertas equivalentes por loja e data." section="Ofertas" message={validId ? 'As ofertas deste produto serão consultadas na FE-014. Origem, disponibilidade e data de captura aparecerão aqui.' : 'Produto não identificado. Selecione um produto real no catálogo.'} destinations={validId ? [
    { label: 'Ver histórico', href: { pathname: '/historico/[productId]', params: { productId } } },
    { label: 'Monitorar produto', href: { pathname: '/alerta', params: { productId } } },
  ] : [{ label: 'Voltar ao catálogo', href: '/catalogo' }]}>
    <PreviewTag>Preço sujeito a atualização</PreviewTag>
  </PreviewScreen>;
}
