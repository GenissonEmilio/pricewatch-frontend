export function isProductId(value: unknown): value is string {
  return typeof value === 'string'
    && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export function productIdFromPush(data: Record<string, unknown>): string | undefined {
  return isProductId(data.productId) ? data.productId : undefined;
}
