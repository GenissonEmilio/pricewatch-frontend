import { useCallback, useEffect, useRef, useState } from 'react';
import type { createApiAdapter } from '../../api/adapter';
import type { Product } from '../../api/contract.generated';

export function useCatalog(api: ReturnType<typeof createApiAdapter> | undefined, q: string, categoryId?: string, pageSize = 20, minPriceCents?: number, maxPriceCents?: number, enabled = true) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [revision, setRevision] = useState(0);
  const nextPage = useRef(1);
  const request = useRef<AbortController | undefined>(undefined);
  const exhausted = useRef(false);

  const load = useCallback(async () => {
    if (!api || !enabled || request.current || exhausted.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(false);
    try {
      const result = await api.call('listProducts', {
        query: { q: q.trim() || undefined, categoryId, minPriceCents, maxPriceCents, page: nextPage.current, pageSize },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setProducts(previous => [...new Map([...previous, ...result.data].map(product => [product.id, product])).values()]);
      nextPage.current = result.meta.page + 1;
      exhausted.current = result.data.length === 0 || result.meta.page * result.meta.pageSize >= result.meta.total;
      setHasMore(!exhausted.current);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (request.current === controller) request.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [api, q, categoryId, pageSize, minPriceCents, maxPriceCents, enabled]);

  useEffect(() => {
    request.current?.abort();
    request.current = undefined;
    nextPage.current = 1;
    exhausted.current = false;
    setProducts([]);
    setHasMore(true);
    void load();
    return () => { request.current?.abort(); };
  }, [load, revision]);

  return { products, loading, error, hasMore, load, refresh: () => setRevision(value => value + 1) };
}
