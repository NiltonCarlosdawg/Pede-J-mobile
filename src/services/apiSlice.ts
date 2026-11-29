import { createApi } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs } from '@reduxjs/toolkit/query/react';
import { isAxiosError } from 'axios';
import http from './api';

import type {
  Address,
  AddressPage,
  AuthResponse,
  ChatMessage,
  CouponValidationResponse,
  DeliveryZone,
  DeliveryZonePage,
  Earnings,
  Order,
  OrderPage,
  OrderRoute,
  PaginatedResponse,
  PaymentResponse,
  Product,
  ProductPage,
  PromotionSummary,
  Restaurant,
  RestaurantPage,
  User,
} from '../types';

type LoginCredentials = {
  identificador: string;
  password: string;
};

type RegisterPayload = {
  nome: string;
  email: string;
  telefone: string;
  password: string;
  role: string;
};

type UpdateProfilePayload = {
  name?: string;
  phone?: string;
  avatar?: string;
};

type CreateOrderPayload = {
  restaurantId: string;
  addressId: string;
  items: {
    productId: string;
    quantity: number;
    notes?: string;
  }[];
  cupomAplicado?: string;
  /** Telefone MCX Express para os pushes (produtos e entrega) */
  paymentPhone?: string;
};

type AddAddressPayload = {
  label: string;
  address: string;
  neighborhood: string;
  city: string;
  latitude: number;
  longitude: number;
  isDefault?: boolean;
};

type EarningsParams = {
  periodo?: string;
};

type DeliveryHistoryParams = {
  desde?: string;
  ate?: string;
  cursor?: string;
  limit?: number;
};

type SearchResponse = {
  restaurants: Restaurant[];
  products: {
    id: string;
    restaurantId: string;
    name: string;
    description?: string;
    price: number | string;
    image?: string;
    category: string;
    isAvailable: boolean;
    isFeatured: boolean;
    restaurant?: { id: string; name: string; image?: string; rating: number };
  }[];
};

/** Erro normalizado produzido pelo baseQuery (formato consumido pelas telas). */
type NormalizedQueryError = {
  status: number | 'TIMEOUT_ERROR' | 'FETCH_ERROR' | 'CUSTOM_ERROR';
  data: { message: string; code?: string };
};

// Transporte via instância axios (interceptores de auth/refresh) — o
// fetchBaseQuery do RTK não é usado, apenas os tipos acima.
const baseQueryWithAuth: BaseQueryFn<FetchArgs | string, unknown, NormalizedQueryError> = async (
  args,
  api,
) => {
  const request = typeof args === 'string' ? { url: args } : args;
  try {
    const response = await http.request({
      url: request.url,
      method: request.method ?? 'GET',
      data: request.body,
      params: request.params,
      signal: api.signal,
      headers: request.headers as Record<string, string> | undefined,
    });
    return { data: response.data };
  } catch (error) {
    if (isAxiosError(error)) {
      const timedOut = error.code === 'ECONNABORTED';
      const data = (error.response?.data ?? {}) as Record<string, unknown>;
      return {
        error: {
          status: timedOut
            ? ('TIMEOUT_ERROR' as const)
            : (error.response?.status ?? ('FETCH_ERROR' as const)),
          data: {
            ...data,
            message:
              typeof data.message === 'string'
                ? data.message
                : timedOut
                  ? 'O servidor demorou muito a responder.'
                  : error.response
                    ? 'Não foi possível concluir o pedido ao servidor.'
                    : 'Sem conexão ao servidor.',
            // Preserva o `code` do backend (ex.: PHONE_NOT_VERIFIED, EMAIL_TAKEN)
            // e só recorre ao código axios quando o corpo não trouxer um.
            code: typeof data.code === 'string' ? data.code : error.code,
          },
        },
      };
    }
    return {
      error: {
        status: 'CUSTOM_ERROR' as const,
        data: { message: 'Não foi possível concluir o pedido ao servidor.' },
      },
    };
  }
};

/** Saldo que a PedeJá deve ao entregador (taxas pagas − transferências feitas). */
export type DriverSettlement = {
  ganho: number;
  pago: number;
  saldo: number;
  pedidos: number;
  pagamentos: {
    id: string;
    amount: number;
    method: string;
    reference: string | null;
    createdAt: string;
  }[];
};

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithAuth,
  tagTypes: [
    'Auth',
    'Restaurant',
    'Menu',
    'Order',
    'Address',
    'Delivery',
    'DeliveryZone',
    'Payment',
    'Promotion',
    'Chat',
  ],
  endpoints: (builder) => ({
    // ---------------------------------------------------------------- Auth
    login: builder.mutation<AuthResponse, LoginCredentials>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    register: builder.mutation<AuthResponse, RegisterPayload>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),
    logout: builder.mutation<void, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
        body: {},
      }),
      invalidatesTags: ['Auth'],
    }),
    getProfile: builder.query<User, void>({
      query: () => '/auth/me',
      providesTags: ['Auth'],
    }),
    updateProfile: builder.mutation<User, UpdateProfilePayload>({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Auth'],
    }),

    // ---------------------------------------------------------- Restaurants
    getRestaurants: builder.query<
      RestaurantPage,
      {
        categoria?: string;
        lat?: number;
        lng?: number;
        promocao?: boolean;
        cursor?: string;
        limit?: number;
      } | void
    >({
      query: (params) => ({
        url: '/restaurants',
        params: params || undefined,
      }),
      providesTags: (result) =>
        Array.isArray(result?.data)
          ? [
              ...result.data.map(({ id }) => ({ type: 'Restaurant' as const, id })),
              { type: 'Restaurant' as const, id: 'LIST' },
            ]
          : [{ type: 'Restaurant' as const, id: 'LIST' }],
    }),
    getRestaurantById: builder.query<Restaurant, string>({
      query: (id) => `/restaurants/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Restaurant', id }],
    }),
    getRestaurantProducts: builder.query<ProductPage, string>({
      query: (restaurantId) => `/restaurants/${restaurantId}/products`,
      providesTags: [{ type: 'Menu', id: 'LIST' }],
    }),
    getRestaurantCategories: builder.query<string[], string>({
      query: (restaurantId) => `/restaurants/${restaurantId}/categories`,
    }),

    // ------------------------------------------------------------- Pesquisa
    searchAll: builder.query<SearchResponse, { q: string; limit?: number }>({
      query: ({ q, limit = 20 }) => ({ url: '/search', params: { q, limit } }),
    }),

    // ---------------------------------------------------------------- Orders
    getOrders: builder.query<
      OrderPage,
      { status?: string; cursor?: string; limit?: number } | void
    >({
      query: (params) => ({
        url: '/orders',
        params: params || undefined,
      }),
      providesTags: (result) =>
        Array.isArray(result?.data)
          ? [
              ...result.data.map(({ id }) => ({ type: 'Order' as const, id })),
              { type: 'Order' as const, id: 'LIST' },
            ]
          : [{ type: 'Order' as const, id: 'LIST' }],
    }),
    getOrderById: builder.query<Order, string>({
      query: (id) => `/orders/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    createOrder: builder.mutation<Order, CreateOrderPayload & { idempotencyKey?: string }>({
      query: ({ idempotencyKey, ...body }) => ({
        url: '/orders',
        method: 'POST',
        body,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      }),
      invalidatesTags: [{ type: 'Order', id: 'LIST' }],
    }),
    getOrderRoute: builder.query<OrderRoute, string>({
      query: (id) => `/orders/${id}/route`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),

    // ----------------------------------------------------------------- Chat
    getMessages: builder.query<
      ChatMessage[] | PaginatedResponse<ChatMessage>,
      { orderId: string; cursor?: string; limit?: number }
    >({
      query: ({ orderId, ...params }) => ({
        url: `/orders/${orderId}/messages`,
        params,
      }),
      providesTags: (_result, _error, { orderId }) => [{ type: 'Chat', id: orderId }],
    }),
    sendMessage: builder.mutation<
      ChatMessage,
      { orderId: string; texto: string; tipo?: 'texto' | 'imagem' | 'sistema' }
    >({
      query: ({ orderId, ...body }) => ({
        url: `/orders/${orderId}/messages`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { orderId }) => [{ type: 'Chat', id: orderId }],
    }),
    markMessagesRead: builder.mutation<void, { orderId: string; lastReadAt?: string }>({
      query: ({ orderId, lastReadAt }) => ({
        url: `/orders/${orderId}/messages/read`,
        method: 'PATCH',
        body: lastReadAt ? { lastReadAt } : {},
      }),
      invalidatesTags: (_result, _error, { orderId }) => [{ type: 'Chat', id: orderId }],
    }),
    getUnreadMessages: builder.query<{ unreadCount: number }, string>({
      query: (orderId) => `/orders/${orderId}/messages/unread-count`,
      providesTags: (_result, _error, orderId) => [{ type: 'Chat', id: orderId }],
    }),

    // ----------------------------------------------------------- Promotions
    getPromotions: builder.query<
      PromotionSummary[] | PaginatedResponse<PromotionSummary>,
      { cursor?: string; limit?: number } | void
    >({
      query: (params) => ({
        url: '/promotions',
        params: params || undefined,
      }),
      providesTags: [{ type: 'Promotion', id: 'LIST' }],
    }),
    validateCoupon: builder.mutation<
      CouponValidationResponse,
      { codigo: string; subtotal: number }
    >({
      query: (body) => ({
        url: '/checkout/validate-coupon',
        method: 'POST',
        body,
      }),
    }),

    // -------------------------------------------------------------- Payments
    initiatePayment: builder.mutation<
      { payment: PaymentResponse },
      {
        orderId: string;
        body: { methodType: string; phoneNumber?: string };
        idempotencyKey?: string;
      }
    >({
      query: ({ orderId, body, idempotencyKey }) => ({
        url: `/orders/${orderId}/payments`,
        method: 'POST',
        body,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      }),
      invalidatesTags: (_result, _error, { orderId }) => [{ type: 'Order', id: orderId }],
    }),
    getPayment: builder.query<{ payment: PaymentResponse }, { orderId: string; paymentId: string }>(
      {
        query: ({ orderId, paymentId }) => `/orders/${orderId}/payments/${paymentId}`,
        providesTags: (_result, _error, { paymentId }) => [{ type: 'Payment', id: paymentId }],
      },
    ),
    getOrderPayments: builder.query<{ payments: PaymentResponse[] }, string>({
      query: (orderId) => `/orders/${orderId}/payments`,
      providesTags: (result, _error, orderId) => [
        { type: 'Order', id: orderId },
        ...(result?.payments.map((p) => ({ type: 'Payment' as const, id: p.id })) ?? []),
      ],
    }),
    retryDeliveryPayment: builder.mutation<
      { payment: PaymentResponse | null },
      { orderId: string; phoneNumber?: string; idempotencyKey?: string }
    >({
      query: ({ orderId, phoneNumber, idempotencyKey }) => ({
        url: `/orders/${orderId}/payments/delivery-retry`,
        method: 'POST',
        body: phoneNumber ? { phoneNumber } : {},
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      }),
      invalidatesTags: (_result, _error, { orderId }) => [{ type: 'Order', id: orderId }],
    }),

    // ------------------------------------------------------------- Addresses
    getAddresses: builder.query<AddressPage, { cursor?: string; limit?: number } | void>({
      query: (params) => ({
        url: '/users/me/addresses',
        params: params || undefined,
      }),
      providesTags: (result) => {
        const list: Address[] | undefined = Array.isArray(result as unknown as Address[])
          ? (result as unknown as Address[])
          : (result as AddressPage | undefined)?.data;
        return Array.isArray(list) && list.length
          ? [
              ...list.map(({ id }) => ({ type: 'Address' as const, id })),
              { type: 'Address' as const, id: 'LIST' },
            ]
          : [{ type: 'Address' as const, id: 'LIST' }];
      },
    }),
    addAddress: builder.mutation<Address, AddAddressPayload>({
      query: (body) => ({
        url: '/users/me/addresses',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Address', id: 'LIST' }],
    }),

    // ------------------------------------------------------- Delivery zones
    getDeliveryZoneLookup: builder.query<
      { zone: { id: string; name: string; fee: number; commission: number } | null },
      { lat: number; lng: number }
    >({
      query: (params) => ({
        url: '/delivery-zones/lookup',
        params,
      }),
      providesTags: [{ type: 'DeliveryZone', id: 'LOOKUP' }],
    }),

    // ------------------------------------------------------------- Delivery
    getAvailableDeliveries: builder.query<OrderPage, { cursor?: string; limit?: number } | void>({
      query: (params) => ({
        url: '/deliveries/available',
        params: params || undefined,
      }),
      providesTags: [{ type: 'Delivery', id: 'LIST' }],
    }),
    acceptDelivery: builder.mutation<Order, { orderId: string; idempotencyKey?: string }>({
      query: ({ orderId, idempotencyKey }) => ({
        url: `/deliveries/${orderId}/accept`,
        method: 'POST',
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      }),
      invalidatesTags: [{ type: 'Delivery', id: 'LIST' }],
    }),
    getDelivery: builder.query<Order, string>({
      // Compatível com o comportamento anterior: tenta /deliveries/:id e,
      // se falhar, cai para /orders/:id. Normaliza `{ order }` -> `Order`.
      async queryFn(orderId, _api, _extraOptions, baseQuery) {
        const primary = await baseQuery({ url: `/deliveries/${orderId}` });
        const fallback =
          'error' in primary && primary.error
            ? await baseQuery({ url: `/orders/${orderId}` })
            : primary;
        if ('error' in fallback && fallback.error) return { error: fallback.error };
        const data = fallback.data as Order | { order?: Order };
        const order =
          data && typeof data === 'object' && 'order' in data && data.order
            ? data.order
            : (data as Order);
        return { data: order };
      },
      providesTags: (_result, _error, orderId) => [
        { type: 'Delivery', id: orderId },
        { type: 'Order', id: orderId },
      ],
    }),
    updateDeliveryStatus: builder.mutation<Order, { orderId: string; status: string }>({
      query: ({ orderId, status }) => ({
        url: `/deliveries/${orderId}/status`,
        method: 'PATCH',
        body: { status },
      }),
      invalidatesTags: (_result, _error, { orderId }) => [
        { type: 'Delivery', id: 'LIST' },
        { type: 'Delivery', id: orderId },
        { type: 'Order', id: orderId },
        { type: 'Order', id: 'LIST' },
      ],
    }),
    getDeliveryHistory: builder.query<OrderPage | Order[], DeliveryHistoryParams | void>({
      query: (params) => ({
        url: '/deliveries/history',
        params: params || undefined,
      }),
      providesTags: [{ type: 'Delivery', id: 'LIST' }],
    }),
    getEarnings: builder.query<Earnings, EarningsParams | void>({
      query: (params) => ({
        url: '/deliveries/earnings',
        params: params || undefined,
      }),
    }),
    getDriverSettlement: builder.query<DriverSettlement, void>({
      query: () => ({ url: '/entregadores/me/settlement' }),
    }),
    toggleLocationSharing: builder.mutation<void, boolean>({
      query: (activo) => ({
        url: '/entregadores/me/location-sharing',
        method: 'PATCH',
        body: { activo },
      }),
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useGetRestaurantsQuery,
  useGetRestaurantByIdQuery,
  useGetRestaurantProductsQuery,
  useGetRestaurantCategoriesQuery,
  useSearchAllQuery,
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useCreateOrderMutation,
  useGetOrderRouteQuery,
  useGetMessagesQuery,
  useSendMessageMutation,
  useMarkMessagesReadMutation,
  useGetUnreadMessagesQuery,
  useGetPromotionsQuery,
  useValidateCouponMutation,
  useInitiatePaymentMutation,
  useGetPaymentQuery,
  useGetOrderPaymentsQuery,
  useRetryDeliveryPaymentMutation,
  useGetAddressesQuery,
  useAddAddressMutation,
  useGetAvailableDeliveriesQuery,
  useAcceptDeliveryMutation,
  useGetDeliveryQuery,
  useUpdateDeliveryStatusMutation,
  useGetDeliveryHistoryQuery,
  useGetDeliveryZoneLookupQuery,
  useGetEarningsQuery,
  useGetDriverSettlementQuery,
  useToggleLocationSharingMutation,
} = apiSlice;
