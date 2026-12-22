import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { isMockApi, priceWatchApi, simulateNextApiFailure } from '@/api/app-client';
import type { Category } from '@/api/contract.generated';
import { Text, View } from '@/components/Themed';
import { AppButton, AppField, ScreenState } from '@/components/ui';
import { useCatalog } from '@/features/catalogo/useCatalog';

export default function CatalogoScreen() {
  const [search, setSearch] = useState('');
  const [q, setQuery] = useState('');
  const [categoryId, setCategory] = useState<string>();
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryError, setCategoryError] = useState(false);
  const [categoryAttempt, retryCategories] = useState(0);
  const catalog = useCatalog(priceWatchApi, q, categoryId, isMockApi ? 2 : 20);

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
    data={catalog.products}
    keyExtractor={product => product.id}
    contentContainerStyle={styles.container}
    ListHeaderComponent={<View style={styles.section}>
      <Text style={styles.title}>Catálogo</Text>
      {isMockApi && <Text>Dados simulados de desenvolvimento</Text>}
      <AppField label="Buscar produtos" value={search} onChangeText={setSearch} maxLength={120} onSubmitEditing={() => setQuery(search.trim())} />
      <AppButton label="Buscar" onPress={() => setQuery(search.trim())} />
      <Text accessibilityRole="header">Categoria</Text>
      <AppButton label="Todas as categorias" variant={categoryId ? 'secondary' : 'primary'} onPress={() => setCategory(undefined)} />
      {categories.map(category => <AppButton key={category.id} label={category.name} variant={categoryId === category.id ? 'primary' : 'secondary'} onPress={() => setCategory(category.id)} />)}
      {categoryError && <ScreenState kind="error" title="Falha ao carregar categorias" onRetry={() => retryCategories(value => value + 1)} />}
    </View>}
    renderItem={({ item }) => <View style={styles.section}>
      <Text style={styles.title}>{item.name}</Text>
      <Text>{categories.find(category => category.id === item.categoryId)?.name ?? 'Categoria indisponível'}</Text>
      <Text>{Object.values(item.variantAttributes).join(' · ')}</Text>
      <Text>{item.lowestEligiblePrice ? (item.lowestEligiblePrice.priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: item.lowestEligiblePrice.currency }) : 'Sem preço elegível'}</Text>
      <Link href={{ pathname: '/produtos/[productId]', params: { productId: item.id } }} asChild>
        <AppButton label={`Ver ofertas de ${item.name}`} variant="secondary" />
      </Link>
      <Link href={{ pathname: '/alertas/novo/[productId]', params: { productId: item.id } }} asChild>
        <AppButton label={`Monitorar ${item.name}`} variant="secondary" />
      </Link>
    </View>}
    ListFooterComponent={<View style={styles.section}>
      {catalog.loading && <ScreenState kind="loading" title="Carregando produtos…" />}
      {catalog.error && <ScreenState kind="error" title={catalog.products.length ? 'Falha ao carregar mais produtos' : 'Falha ao carregar produtos'} onRetry={() => void catalog.load()} />}
      {!catalog.loading && !catalog.error && !catalog.products.length && <ScreenState kind="empty" title="Nenhum produto encontrado" />}
      {!catalog.loading && !catalog.error && catalog.hasMore && <AppButton label="Carregar mais" onPress={() => void catalog.load()} />}
      {!catalog.hasMore && catalog.products.length > 0 && <Text>Você chegou ao fim da lista.</Text>}
      {isMockApi && catalog.hasMore && !catalog.loading && <AppButton label="Simular falha ao carregar mais" variant="secondary" onPress={() => { simulateNextApiFailure(); void catalog.load(); }} />}
    </View>}
  />;
}
const styles = StyleSheet.create({ container: { padding: 24, gap: 16 }, section: { gap: 12, paddingVertical: 12 }, title: { fontSize: 20, fontWeight: 'bold' } });
