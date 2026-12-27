import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { Category, Product } from '@/api/contract.generated';
import { AppButton, AppCard, AppField, AppText, Chip, fonts, Icon, IconButton, illustrations, MockTools, PriceTag, ScreenState, softShadow, uiColors } from '@/components/ui';
import { useCatalog } from '@/features/catalogo/useCatalog';
import { parsePriceFilter } from '@/features/catalogo/priceFilter';
import { formatDateTime } from '@/features/formato';
import { formatMoney } from '@/features/produto/ofertas';
import { ProductImage } from '@/features/produto/ProductImage';

export default function CatalogoScreen() {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [categoryId, setCategory] = useState<string>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [showFilters, setShowFilters] = useState(false);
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

  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    <View style={styles.header}>
      <View style={styles.logo}><Icon name="tag" filled color={uiColors.ink} size={22} /></View>
      <AppText variant="heading" style={styles.brand}>PriceWatch</AppText>
      <Link href="/conta" asChild><IconButton icon="account" label="Minha conta" /></Link>
    </View>
    {!priceWatchApi ? <ScreenState kind="error" title="Configure uma URL válida para a API" /> : <FlatList
      data={canQuery ? catalog.products : []}
      numColumns={2}
      columnWrapperStyle={styles.columns}
      keyboardShouldPersistTaps="handled"
      keyExtractor={product => product.id}
      contentContainerStyle={styles.list}
      refreshing={false}
      onRefresh={catalog.refresh}
      ListHeaderComponent={<View style={styles.section}>
        <AppText variant="display" accessibilityRole="header">Compare antes{'\n'}de comprar</AppText>
        <View style={styles.search}>
          <View style={styles.searchField}>
            <AppField label="Buscar produtos" icon="catalog" placeholder="Fone, teclado, celular…" value={search} onChangeText={setSearch} maxLength={120} returnKeyType="search" />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Filtrar por preço" accessibilityState={{ expanded: showFilters }} onPress={() => setShowFilters(value => !value)} style={styles.filterButton}>
            <Icon name={showFilters ? 'close' : 'filter'} color={uiColors.surface} size={24} />
          </Pressable>
        </View>
        {showFilters && <View style={styles.prices}>
          <View style={styles.price}><AppField label="Preço mínimo (R$)" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" placeholder="0,00" /></View>
          <View style={styles.price}><AppField label="Preço máximo (R$)" value={maximum} onChangeText={setMaximum} keyboardType="decimal-pad" placeholder="0,00" /></View>
        </View>}
        {priceError && <AppText variant="caption" accessibilityRole="alert" color={uiColors.danger}>{priceError}</AppText>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chips} contentContainerStyle={styles.chipsContent}>
          <Chip label="Tudo" accessibilityLabel="Todas as categorias" selected={!categoryId} onPress={() => setCategory(undefined)} />
          {categories.map(category => <Chip key={category.id} label={category.name} selected={categoryId === category.id} onPress={() => setCategory(category.id)} />)}
        </ScrollView>
        {categoryError && <ScreenState kind="error" title="Falha ao carregar categorias" onRetry={() => retryCategories(value => value + 1)} />}
        {filtered
          ? <AppButton label="Limpar filtros" icon="close" size="small" variant="secondary" onPress={clearFilters} />
          : <AlertBanner />}
        <View style={styles.productsTitle}>
          <AppText variant="heading" accessibilityRole="header" style={styles.brand}>{filtered ? 'Resultados' : 'Produtos'}</AppText>
          <IconButton icon="refresh" label="Atualizar catálogo" onPress={catalog.refresh} />
        </View>
      </View>}
      renderItem={({ item }) => <ProductCard product={item} />}
      ListFooterComponent={<View style={styles.footer}>
        {!priceError && (searchPending || catalog.loading) && <ScreenState kind="loading" title="Carregando produtos…" />}
        {canQuery && catalog.error && <ScreenState kind="error" title={catalog.products.length ? 'Falha ao carregar mais produtos' : 'Falha ao carregar produtos'} onRetry={() => void catalog.load()} />}
        {canQuery && !catalog.loading && !catalog.error && !catalog.products.length && <ScreenState kind="empty" title="Nenhum produto encontrado" message="Tente outro nome ou limpe os filtros." />}
        {canQuery && !catalog.loading && !catalog.error && catalog.hasMore && <AppButton label="Carregar mais" variant="secondary" onPress={() => void catalog.load()} />}
        {canQuery && !catalog.hasMore && catalog.products.length > 0 && <AppText variant="caption" style={styles.end}>Você chegou ao fim da lista.</AppText>}
        <AppText variant="caption" style={styles.end}>Os preços vêm de capturas periódicas. Atualizar não faz uma nova captura.</AppText>
        {isMockApi && <MockTools title="Dados simulados de desenvolvimento">
          {canQuery && catalog.hasMore && !catalog.loading && <AppButton label="Simular falha ao carregar mais" size="small" variant="ghost" onPress={() => { simulateNextApiFailure(); void catalog.load(); }} />}
        </MockTools>}
      </View>}
    />}
  </SafeAreaView>;
}

function AlertBanner() {
  return <View style={styles.banner}>
    <View style={styles.bannerText}>
      <AppText variant="heading" color={uiColors.surface}>Avisamos quando o preço cair</AppText>
      <Link href="/(tabs)/monitoramento" asChild>
        <AppButton label="Ver meus alertas" size="small" variant="lime" style={styles.bannerButton} />
      </Link>
    </View>
    <Image source={illustrations.bell} style={styles.bannerImage} accessible={false} />
  </View>;
}

function ProductCard({ product }: { product: Product }) {
  const price = product.lowestEligiblePrice;
  const money = price && formatMoney(price.priceCents, price.currency);
  return <View style={styles.card}>
    <Link href={{ pathname: '/produtos/[productId]', params: { productId: product.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver ofertas de ${product.name}`}
        accessibilityHint={money ? `Menor preço ${money}` : 'Sem preço no momento'}
      >
        <AppCard style={styles.cardBody}>
          <ProductImage name={product.name} imageUrl={product.imageUrl} style={styles.cardImage} />
          <View style={styles.cardText}>
            <AppText variant="strong" numberOfLines={2} style={styles.cardName}>{product.name}</AppText>
            <AppText variant="caption" numberOfLines={1}>{product.brand ?? (Object.values(product.variantAttributes).join(' · ') || ' ')}</AppText>
            {money ? <PriceTag price={money} /> : <AppText style={styles.noPrice}>Sem preço agora</AppText>}
            <AppText variant="caption" numberOfLines={1} style={styles.cardDate}>{price ? `Visto ${formatDateTime(price.observedAt)}` : ' '}</AppText>
          </View>
        </AppCard>
      </Pressable>
    </Link>
    <View style={styles.cardAlert}>
      <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: product.id } }} asChild>
        <IconButton icon="alert" label={`Monitorar ${product.name}`} />
      </Link>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: uiColors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 8, width: '100%', maxWidth: 680, alignSelf: 'center' },
  logo: { width: 38, height: 38, borderRadius: 13, backgroundColor: uiColors.lime, alignItems: 'center', justifyContent: 'center' },
  brand: { flex: 1 },
  list: { padding: 20, paddingTop: 10, paddingBottom: 32, gap: 14, width: '100%', maxWidth: 680, alignSelf: 'center' },
  section: { gap: 16 },
  search: { flexDirection: 'row', gap: 10 },
  searchField: { flex: 1 },
  filterButton: { width: 66, height: 66, borderRadius: 20, backgroundColor: uiColors.ink, alignItems: 'center', justifyContent: 'center' },
  prices: { flexDirection: 'row', gap: 10 },
  price: { flex: 1 },
  // A faixa de categorias rola até a borda da tela.
  chips: { marginHorizontal: -20 },
  chipsContent: { paddingHorizontal: 20, gap: 8 },
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: uiColors.ink, borderRadius: 28, paddingLeft: 20, paddingVertical: 14, overflow: 'hidden' },
  bannerText: { flex: 1, gap: 6 },
  bannerButton: { alignSelf: 'flex-start', marginTop: 8 },
  bannerImage: { width: 116, height: 116, marginRight: 10 },
  productsTitle: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  columns: { gap: 14 },
  card: { flex: 1, maxWidth: '50%' },
  cardBody: { padding: 8, boxShadow: softShadow },
  // O recuo à direita deixa a imagem livre do botão de alerta.
  cardImage: { height: 146, borderRadius: 18, paddingRight: 34 },
  cardText: { gap: 4, paddingHorizontal: 6, paddingTop: 12, paddingBottom: 6 },
  cardName: { minHeight: 42 },
  noPrice: { color: uiColors.muted, fontFamily: fonts.bold, lineHeight: 31 },
  cardDate: { fontSize: 12 },
  cardAlert: { position: 'absolute', top: 12, right: 12 },
  footer: { gap: 14 },
  end: { textAlign: 'center' },
});
