import { PreviewField, PreviewScreen, PreviewTag } from '@/components/PreviewScreen';
import { apiConfig } from '@/config/api';

export default function CatalogoScreen() {
  return <PreviewScreen title="Catálogo" subtitle="Encontre produtos e compare ofertas observadas." section="Produtos" statusKind={apiConfig.status === 'invalid' ? 'error' : 'empty'} message={apiConfig.status === 'invalid' ? 'A URL pública da API é inválida.' : 'Ainda não há produtos carregados. A consulta real será implementada na FE-012.'} destinations={[{ label: 'Explorar busca e filtros', href: '/busca', detail: 'Texto, categoria e faixa de preço' }]}>
    <PreviewField label="Pesquisar" placeholder="Pesquise qualquer produto..." />
    <PreviewTag>Todos os produtos</PreviewTag>
  </PreviewScreen>;
}
