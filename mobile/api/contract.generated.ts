// Gerado por npm run contract:generate. Não editar manualmente.
// GenissonEmilio/pricewatch-backend@5571f4b8c1f8a4a030964797f2d5e4c4dba42540 / docs/openapi.yaml
// OpenAPI 3.1.0; API 1.0.0; SHA-256 944d3986a7f9ad7bbdf5c8dce97b59599774b534babb15156fc8ec5f90aaaf4e

export type Uuid = string;

export type UtcDateTime = string;

export type PriceCents = number;

export type AmountCents = number;

export type Currency = string;

export type HttpsUrl = string;

export type ErrorEnvelope = { "error": { "code": string; "message": string; "fields"?: ({ "field": string; "message": string; })[]; }; };

export type Pagination = { "page": number; "pageSize": number; "total": number; };

export type Email = string;

export type Password = string;

export type RegisterInput = { "name": string; "email": Email; "password": Password; };

export type LoginInput = { "email": Email; "password": string; };

export type RefreshToken = string;

export type RefreshTokenInput = { "refreshToken": RefreshToken; };

export type User = { "id": Uuid; "name": string; "email": Email; "role": "consumer" | "admin"; };

export type Session = { "user": User; "accessToken": string; "refreshToken": RefreshToken; "tokenType": "Bearer"; "expiresIn": number; "refreshExpiresAt": UtcDateTime; };

export type AlertStatus = "active" | "paused";

export type CreateAlertInput = { "productId": Uuid; "targetPriceCents": PriceCents; };

export type UpdateAlertInput = { "targetPriceCents"?: PriceCents; "status"?: AlertStatus; };

export type Alert = { "id": Uuid; "productId": Uuid; "targetPriceCents": PriceCents; "currency": "BRL"; "status": AlertStatus; "lastTriggeredAt": (UtcDateTime) | (null); "createdAt": UtcDateTime; "updatedAt": UtcDateTime; };

export type Notification = { "id": Uuid; "type": "price_target_reached"; "alertId": Uuid; "productId": Uuid; "offerId": Uuid; "priceCents": PriceCents; "targetPriceCents": PriceCents; "currency": "BRL"; "observedAt": UtcDateTime; "createdAt": UtcDateTime; "readAt": (UtcDateTime) | (null); };

export type ReadNotification = (Notification) & ({ "readAt"?: UtcDateTime; });

export type PushDeviceRegistration = { "expoPushToken": string; "platform": "android" | "ios"; };

export type PushDeviceEnvelope = { "data": { "id": Uuid; }; };

export type Category = { "id": Uuid; "name": string; };

export type Product = { "id": Uuid; "name": string; "brand": string | null; "imageUrl": (HttpsUrl) | (null); "categoryId": Uuid; "variantAttributes": { [key: string]: string; }; "lowestEligiblePrice": (LowestEligiblePrice) | (null); };

export type LowestEligiblePrice = { "offerId": Uuid; "priceCents": PriceCents; "currency": "BRL"; "observedAt": UtcDateTime; "validUntil": UtcDateTime; };

export type Seller = { "id": Uuid; "name": string; };

export type Source = { "code": string; "name": string; };

export type Shipping = ({ "status": "unknown"; }) | ({ "status": "quoted"; "amountCents": AmountCents; "totalCents": PriceCents; "deliveryScope": string; });

export type Availability = "in_stock" | "out_of_stock" | "unknown";

export type ObservationTimeBasis = "provider" | "fetched";

export type Observation = { "priceCents": (PriceCents) | (null); "currency": (Currency) | (null); "shipping": Shipping; "availability": Availability; "sourceUrl": HttpsUrl; "observedAt": UtcDateTime; "observedAtBasis": ObservationTimeBasis; "fetchedAt": UtcDateTime; };

export type Offer = { "id": Uuid; "productId": Uuid; "seller": Seller; "source": Source; "latest": Observation; "validUntil": UtcDateTime; "freshness": "fresh" | "expired"; "eligible": boolean; };

export type Snapshot = { "id": Uuid; "offerId": Uuid; "seller": Seller; "source": Source; "observation": Observation; };

export type SnapshotInput = { "observation": Observation; "reason": string; };

export type UserEnvelope = { "data": User; };

export type SessionEnvelope = { "data": Session; };

export type AlertEnvelope = { "data": Alert; };

export type ReadNotificationEnvelope = { "data": ReadNotification; };

export type ProductEnvelope = { "data": Product; };

export type SnapshotEnvelope = { "data": Snapshot; };

export type AlertList = { "data": (Alert)[]; "meta": Pagination; };

export type NotificationList = { "data": (Notification)[]; "meta": Pagination; };

export type CategoryList = { "data": (Category)[]; "meta": Pagination; };

export type ProductList = { "data": (Product)[]; "meta": Pagination; };

export type OfferList = { "data": (Offer)[]; "meta": Pagination; };

export type SnapshotList = { "data": (Snapshot)[]; "meta": Pagination; };

export type ApiOperations = {
  getHealth: { input: { signal?: AbortSignal; }; output: { "data": { "status": "ok"; }; } };
  getReadiness: { input: { signal?: AbortSignal; }; output: { "data": { "status": "ready"; }; } };
  register: { input: { body: RegisterInput; signal?: AbortSignal; }; output: UserEnvelope };
  login: { input: { body: LoginInput; signal?: AbortSignal; }; output: SessionEnvelope };
  refreshSession: { input: { body: RefreshTokenInput; signal?: AbortSignal; }; output: SessionEnvelope };
  logout: { input: { body: RefreshTokenInput; signal?: AbortSignal; }; output: undefined };
  getCurrentUser: { input: { signal?: AbortSignal; }; output: UserEnvelope };
  listAlerts: { input: { query?: { "page"?: number; "pageSize"?: number; "status"?: AlertStatus; }; signal?: AbortSignal; }; output: AlertList };
  createAlert: { input: { body: CreateAlertInput; signal?: AbortSignal; }; output: AlertEnvelope };
  getAlert: { input: { path: { "id": Uuid; }; signal?: AbortSignal; }; output: AlertEnvelope };
  updateAlert: { input: { path: { "id": Uuid; }; body: UpdateAlertInput; signal?: AbortSignal; }; output: AlertEnvelope };
  deleteAlert: { input: { path: { "id": Uuid; }; signal?: AbortSignal; }; output: undefined };
  listNotifications: { input: { query?: { "page"?: number; "pageSize"?: number; "read"?: boolean; }; signal?: AbortSignal; }; output: NotificationList };
  markNotificationRead: { input: { path: { "id": Uuid; }; signal?: AbortSignal; }; output: ReadNotificationEnvelope };
  registerPushDevice: { input: { body: PushDeviceRegistration; signal?: AbortSignal; }; output: PushDeviceEnvelope };
  removePushDevice: { input: { path: { "id": Uuid; }; signal?: AbortSignal; }; output: undefined };
  listCategories: { input: { query?: { "page"?: number; "pageSize"?: number; }; signal?: AbortSignal; }; output: CategoryList };
  listProducts: { input: { query?: { "page"?: number; "pageSize"?: number; "q"?: string; "categoryId"?: Uuid; "minPriceCents"?: PriceCents; "maxPriceCents"?: PriceCents; }; signal?: AbortSignal; }; output: ProductList };
  getProduct: { input: { path: { "id": Uuid; }; signal?: AbortSignal; }; output: ProductEnvelope };
  listProductOffers: { input: { path: { "id": Uuid; }; query?: { "page"?: number; "pageSize"?: number; }; signal?: AbortSignal; }; output: OfferList };
  listPriceHistory: { input: { path: { "id": Uuid; }; query?: { "page"?: number; "pageSize"?: number; "days"?: 30 | 60 | 90; "offerId"?: Uuid; }; signal?: AbortSignal; }; output: SnapshotList };
  createPriceSnapshot: { input: { path: { "id": Uuid; }; headers: { "Idempotency-Key": string; }; body: SnapshotInput; signal?: AbortSignal; }; output: SnapshotEnvelope };
};
