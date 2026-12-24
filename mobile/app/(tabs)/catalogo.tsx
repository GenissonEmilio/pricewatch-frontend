import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { Category } from '@/api/contract.generated';
import { Text, View } from '@/components/Themed';
import { AppButton, AppField, ScreenState } from '@/components/ui';
import { useCatalog } from '@/features/catalogo/useCatalog';
import { parsePriceFilter } from '@/features/catalogo/priceFilter';

export default function CatalogoScreen() {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [minimum, setMinimum] = useState('');
  const [maximum, setMaximum] = useState('');
  const [categoryId, setCategory] = useState<string>();
  const [categories, setCategories] = useState<Category[]>([]);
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
  const catalog = useCatalog(priceWatchApi, q, categoryId, isMockApi ? 2 : 20,
    minPriceCents, maxPriceCents, canQuery);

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

  if (!priceWatchApi) return <ScreenState kind="error" title="Configure uma URL válida para a API" />;

  return <FlatList
    data={canQuery ? catalog.products : []}
    keyboardShouldPersistTaps="handled"
    keyExtractor={product => product.id}
    contentContainerStyle={styles.container}
    ListHeaderComponent={<View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>Catálogo</Text>
      {isMockApi && <Text>Dados simulados de desenvolvimento</Text>}
      <Text>Preços de capturas periódicas; a atualização consulta os dados disponíveis, sem coleta instantânea.</Text>
      <AppButton label="Atualizar catálogo" variant="secondary" onPress={catalog.refresh} />
      <AppField label="Buscar produtos" value={search} onChangeText={setSearch} maxLength={120} />
      <AppField label="Preço mínimo (R$)" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" />
      <AppField label="Preço máximo (R$)" value={maximum} onChangeText={setMaximum} keyboardType="decimal-pad" />
      {priceError && <Text accessibilityRole="alert">{priceError}</Text>}
      <AppButton label="Limpar filtros" variant="secondary" onPress={() => { setSearch(''); setQuery(''); setCategory(undefined); setMinimum(''); setMaximum(''); }} />
      <Text accessibilityRole="header">Categoria</Text>
      <AppButton label="Todas as categorias" accessibilityState={{ selected: !categoryId }} variant={categoryId ? 'secondary' : 'primary'} onPress={() => setCategory(undefined)} />
      {categories.map(category => <AppButton key={category.id} label={category.name} accessibilityState={{ selected: categoryId === category.id }} variant={categoryId === category.id ? 'primary' : 'secondary'} onPress={() => setCategory(category.id)} />)}
      {categoryError && <ScreenState kind="error" title="Falha ao carregar categorias" onRetry={() => retryCategories(value => value + 1)} />}
    </View>}
    renderItem={({ item }) => <View style={styles.section}>
      <Text style={styles.title}>{item.name}</Text>
      <Text>{categories.find(category => category.id === item.categoryId)?.name ?? 'Categoria indisponível'}</Text>
      <Text>{Object.values(item.variantAttributes).join(' · ')}</Text>
      <Text>{item.lowestEligiblePrice ? (item.lowestEligiblePrice.priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: item.lowestEligiblePrice.currency }) : 'Sem preço elegível'}</Text>
      {item.lowestEligiblePrice && <>
        <Text>Observado em {new Date(item.lowestEligiblePrice.observedAt).toLocaleString('pt-BR')}</Text>
        <Text>Válido até {new Date(item.lowestEligiblePrice.validUntil).toLocaleString('pt-BR')}</Text>
        <Text>Fonte e horário da captura no detalhe do produto.</Text>
      </>}
      <Link href={{ pathname: '/produtos/[productId]', params: { productId: item.id } }} asChild>
        <AppButton label={`Ver ofertas de ${item.name}`} variant="secondary" />
      </Link>
      <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: item.id } }} asChild>
        <AppButton label={`Monitorar ${item.name}`} variant="secondary" />
      </Link>
    </View>}
    ListFooterComponent={<View style={styles.section}>
      {!priceError && (searchPending || catalog.loading) && <ScreenState kind="loading" title="Carregando produtos…" />}
      {canQuery && catalog.error && <ScreenState kind="error" title={catalog.products.length ? 'Falha ao carregar mais produtos' : 'Falha ao carregar produtos'} onRetry={() => void catalog.load()} />}
      {canQuery && !catalog.loading && !catalog.error && !catalog.products.length && <ScreenState kind="empty" title="Nenhum produto encontrado" />}
      {canQuery && !catalog.loading && !catalog.error && catalog.hasMore && <AppButton label="Carregar mais" onPress={() => void catalog.load()} />}
      {canQuery && !catalog.hasMore && catalog.products.length > 0 && <Text>Você chegou ao fim da lista.</Text>}
      {isMockApi && canQuery && catalog.hasMore && !catalog.loading && <AppButton label="Simular falha ao carregar mais" variant="secondary" onPress={() => { simulateNextApiFailure(); void catalog.load(); }} />}
    </View>}
  />;
}
const styles = StyleSheet.create({ container: { padding: 24, gap: 16 }, section: { gap: 12, paddingVertical: 12 }, title: { fontSize: 20, fontWeight: 'bold' } });
