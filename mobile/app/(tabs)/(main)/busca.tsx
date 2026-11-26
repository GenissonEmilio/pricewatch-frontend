import { PreviewField, PreviewScreen, PreviewTag } from '@/components/PreviewScreen';

export default function BuscaScreen() {
  return <PreviewScreen title="Buscar" subtitle="Refine a consulta antes de comparar preços." section="Resultados" message="A busca e seus filtros serão conectados à API na FE-013. Não há resultados simulados." destinations={[{ label: 'Voltar ao catálogo', href: '/catalogo' }]}>
    <PreviewField label="Produto" placeholder="O que você procura?" />
    <PreviewTag>Categoria: todas</PreviewTag>
    <PreviewField label="Faixa de preço" placeholder="Mínimo e máximo" />
  </PreviewScreen>;
}
