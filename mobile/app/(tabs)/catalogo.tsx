import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { Category, Product } from '@/api/contract.generated';
import { Text } from '@/components/Themed';
import { AppButton, AppCard, AppField, Badge, Chip, IconButton, IconTile, ScreenHeader, ScreenState, uiColors } from '@/components/ui';
import { useCatalog } from '@/features/catalogo/useCatalog';
import { parsePriceFilter } from '@/features/catalogo/priceFilter';
import { formatMoney } from '@/features/produto/ofertas';

export default function CatalogoScreen() {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [categoryId, setCategory] = useState<string>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [showPriceFilter, setShowPriceFilter] = useState(false);
  const [categoryError, setCategoryError] = useState(false);
  const [categoryAttempt, retryCategories] = useState(0);
  const minPriceCents = parsePriceFilter(minimum);
  const maxPriceCents = parsePriceFilter(maximum);
  const priceError = Number.isNaN(minPriceCents) || Number.isNaN(maxPriceCents)
    ? 'Informe valores em reais com até duas casas decimais.'
    : minPriceCents !== undefined && maxPriceCents !== undefined && minPriceCents > maxPriceCents
      ? 'O preço mínimo deve ser menor ou igual ao máximo.' : undefined;
  const searchPending = search.trim() !== q;
  const canQuery = !priceError && !searchPending;
  const filtered = Boolean(search || categoryId || minimum || maximum);
  const catalog = useCatalog(priceWatchApi, q, categoryId, isMockApi ? 2 : 20,
    minPriceCents, maxPriceCents, canQuery);

  function clearFilters() {
    setSearch('');
    setQuery('');
    setCategory(undefined);
    setMinimum('');
    setMaximum('');
  }

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadCategories() {
      if (!priceWatchApi) return;
      setCategoryError(false);
      try {
        const items = new Map<string, Category>();
        for (let page = 1; ; page += 1) {
          const result = await priceWatchApi.call('listCategories', { query: { page, pageSize: 50 }, signal: controller.signal });
          if (controller.signal.aborted) return;
          for (const category of result.data) items.set(category.id, category);
          if (!result.data.length || page * result.meta.pageSize >= result.meta.total) break;
        }
        setCategories([...items.values()]);
      } catch {
        if (!controller.signal.aborted) setCategoryError(true);
      }
    }
    void loadCategories();
    return () => controller.abort();
  }, [categoryAttempt]);

  return <View style={styles.screen}>
    <ScreenHeader
      title="Catálogo"
      subtitle="Compare preços e crie alertas"
      actions={<>
        <IconButton icon="refresh" label="Atualizar catálogo" variant="onDark" onPress={catalog.refresh} />
        <Link href="/conta" asChild>
          <IconButton icon="account" label="Minha conta" variant="onDark" />
        </Link>
      </>}
    />
    {!priceWatchApi ? <View style={styles.list}><ScreenState kind="error" title="Configure uma URL válida para a API" /></View> : <FlatList
      data={canQuery ? catalog.products : []}
      keyboardShouldPersistTaps="handled"
      keyExtractor={product => product.id}
      contentContainerStyle={styles.list}
      refreshing={false}
      onRefresh={catalog.refresh}
      ListHeaderComponent={<View style={styles.section}>
        {isMockApi && <Badge label="Dados simulados de desenvolvimento" tone="warning" />}
        <AppField label="Buscar produtos" icon="catalog" placeholder="Nome do produto" value={search} onChangeText={setSearch} maxLength={120} returnKeyType="search" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chips} contentContainerStyle={styles.chipsContent}>
          <Chip label="Todas" accessibilityLabel="Todas as categorias" selected={!categoryId} onPress={() => setCategory(undefined)} />
          {categories.map(category => <Chip key={category.id} label={category.name} selected={categoryId === category.id} onPress={() => setCategory(category.id)} />)}
        </ScrollView>
        {categoryError && <ScreenState kind="error" title="Falha ao carregar categorias" onRetry={() => retryCategories(value => value + 1)} />}
        <View style={styles.row}>
          <AppButton label="Filtrar por preço" icon="filter" variant="secondary" style={styles.grow} accessibilityState={{ expanded: showPriceFilter }} onPress={() => setShowPriceFilter(value => !value)} />
          {filtered && <AppButton label="Limpar filtros" variant="secondary" style={styles.grow} onPress={clearFilters} />}
        </View>
        {showPriceFilter && <View style={styles.row}>
          <View style={styles.grow}><AppField label="Preço mínimo (R$)" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" placeholder="0,00" /></View>
          <View style={styles.grow}><AppField label="Preço máximo (R$)" value={maximum} onChangeText={setMaximum} keyboardType="decimal-pad" placeholder="0,00" /></View>
        </View>}
        {priceError && <Text accessibilityRole="alert" style={styles.error}>{priceError}</Text>}
        <Text style={styles.caption}>Preços de capturas periódicas; atualizar não faz uma coleta instantânea.</Text>
      </View>}
      renderItem={({ item }) => <ProductCard product={item} category={categories.find(category => category.id === item.categoryId)?.name ?? 'Categoria indisponível'} />}
      ListFooterComponent={<View style={styles.section}>
        {!priceError && (searchPending || catalog.loading) && <ScreenState kind="loading" title="Carregando produtos…" />}
        {canQuery && catalog.error && <ScreenState kind="error" title={catalog.products.length ? 'Falha ao carregar mais produtos' : 'Falha ao carregar produtos'} onRetry={() => void catalog.load()} />}
        {canQuery && !catalog.loading && !catalog.error && !catalog.products.length && <ScreenState kind="empty" title="Nenhum produto encontrado" />}
        {canQuery && !catalog.loading && !catalog.error && catalog.hasMore && <AppButton label="Carregar mais" variant="secondary" onPress={() => void catalog.load()} />}
        {canQuery && !catalog.hasMore && catalog.products.length > 0 && <Text style={styles.end}>Você chegou ao fim da lista.</Text>}
        {isMockApi && canQuery && catalog.hasMore && !catalog.loading && <AppButton label="Simular falha ao carregar mais" variant="secondary" onPress={() => { simulateNextApiFailure(); void catalog.load(); }} />}
      </View>}
    />}
  </View>;
}

function ProductCard({ product, category }: { product: Product; category: string }) {
  const price = product.lowestEligiblePrice;
  const date = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  return <AppCard style={styles.card}>
    <View style={styles.product}>
      <IconTile icon="product" />
      <View style={styles.productText}>
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.caption}>{[category, ...Object.values(product.variantAttributes)].join(' · ')}</Text>
      </View>
    </View>
    {price ? <View>
      <Text style={styles.caption}>Menor preço</Text>
      <Text style={styles.price}>{formatMoney(price.priceCents, price.currency)}</Text>
      <Text style={styles.caption}>Observado em {date(price.observedAt)} · válido até {date(price.validUntil)}</Text>
    </View> : <Badge label="Sem preço elegível" tone="neutral" />}
    <View style={styles.row}>
      <Link href={{ pathname: '/produtos/[productId]', params: { productId: product.id } }} asChild>
        <AppButton label="Ver ofertas" accessibilityLabel={`Ver ofertas de ${product.name}`} style={styles.grow} />
      </Link>
      <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: product.id } }} asChild>
        <AppButton label="Monitorar" icon="alert" accessibilityLabel={`Monitorar ${product.name}`} variant="secondary" style={styles.grow} />
      </Link>
    </View>
  </AppCard>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  list: { padding: 20, paddingBottom: 32, gap: 14 },
  section: { gap: 14 },
  // A faixa de categorias rola até a borda da tela.
  chips: { marginHorizontal: -20 },
  chipsContent: { paddingHorizontal: 20, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  grow: { flexGrow: 1, flexBasis: 130 },
  card: { gap: 14 },
  product: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  productText: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '700' },
  price: { fontSize: 24, fontWeight: '700' },
  caption: { color: uiColors.muted, fontSize: 13 },
  end: { color: uiColors.muted, textAlign: 'center' },
  error: { color: uiColors.danger },
});
