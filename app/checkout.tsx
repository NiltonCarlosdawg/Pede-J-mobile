import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Sentry from '@sentry/react-native';

import { Header } from '../src/components/ui/Header';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import {
  classifyOrderError,
  useSubmitOrderMutation,
  type OrderMutationError,
} from '../src/hooks/useSubmitOrderMutation';
import { useTheme } from '../src/hooks/useTheme';
import { notifyOrderConfirmed } from '../src/services/notifications';
import { useAppDispatch, useAppSelector } from '../src/store';
import {
  addCoupon,
  applyCoupon,
  removeCoupon,
  selectAppliedCoupon,
  calculateDiscount,
} from '../src/store/promotionsSlice';
import {
  selectCartItems,
  selectCartRestaurantId,
  selectCartSubtotal,
} from '../src/store/cartSelectors';
import { clearCart } from '../src/store/cartSlice';
import { addOrder, type Order as OrderSnapshot } from '../src/store/ordersSlice';
import { selectPaymentMethods, isPaymentMethodAvailable } from '../src/store/paymentMethodsSlice';
import {
  useGetAddressesQuery,
  useValidateCouponMutation,
  useGetRestaurantByIdQuery,
  useGetDeliveryZoneLookupQuery,
  useGetProfileQuery,
} from '../src/hooks/useApi';
import { formatPrice, spacing, typography } from '../src/theme';
import type { Address, PaymentMethod } from '../src/types';
import * as Crypto from 'expo-crypto';

const ROW_HIT_SLOP = { top: 14, bottom: 14, left: 10, right: 10 };

function buildOrderSnapshot(params: {
  items: ReturnType<typeof selectCartItems>;
  address: Address;
  payment: PaymentMethod;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  orderId: string;
}): OrderSnapshot {
  return {
    id: params.orderId,
    items: params.items.map((item) => ({
      id: item.id,
      title: item.title,
      quantity: item.quantity,
      price: item.price,
    })),
    address: {
      id: params.address.id,
      label: params.address.label,
      address: params.address.address,
      neighborhood: params.address.neighborhood,
      city: params.address.city,
    },
    payment: {
      id: params.payment.id,
      type: params.payment.type,
      label: params.payment.label,
    },
    subtotal: params.subtotal,
    deliveryFee: params.deliveryFee,
    discount: params.discount,
    total: params.total,
    status: 'pending',
    createdAt: new Date().toISOString(),
    estimatedDelivery: '30-45 min',
  };
}

export default function CheckoutScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const cartRestaurantId = useAppSelector(selectCartRestaurantId);
  const appliedCoupon = useAppSelector(selectAppliedCoupon);
  const paymentMethods = useAppSelector(selectPaymentMethods);
  const { colors } = useTheme();

  const {
    data: apiAddresses,
    isFetching: addressesLoading,
    error: addressesError,
    refetch: refetchAddresses,
  } = useGetAddressesQuery(undefined, { refetchOnFocus: true, refetchOnReconnect: true });

  const addresses: Address[] = useMemo(() => {
    if (Array.isArray(apiAddresses)) return apiAddresses as unknown as Address[];
    if (Array.isArray((apiAddresses as any)?.data)) return (apiAddresses as any).data as Address[];
    return [];
  }, [apiAddresses]);

  const [selectedAddress, setSelectedAddress] = useState<string>('');
  const [selectedPayment, setSelectedPayment] = useState<string>('');
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [orderError, setOrderError] = useState<OrderMutationError | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  // Telefone MCX Express para os pushes (produtos + entrega); pré-preenchido
  // com o telefone do perfil.
  const { data: profile } = useGetProfileQuery(undefined);
  const [paymentPhone, setPaymentPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);

  const submitMutation = useSubmitOrderMutation();
  const [validateCouponMutation] = useValidateCouponMutation();
  const retryPayloadRef = useRef<{
    payload: Record<string, unknown>;
    idempotencyKey: string;
  } | null>(null);

  useEffect(() => {
    if (phoneTouched || paymentPhone || !profile?.phone) return;
    const digits = profile.phone.replace(/\D/g, '').slice(-9);
    if (digits.length === 9) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pré-preenche uma vez
      setPaymentPhone(digits);
    }
  }, [profile, phoneTouched, paymentPhone]);

  useEffect(() => {
    if (!addresses.length) return;
    const preferred = addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? '';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- escolhe o endereço preferido quando a lista da API carrega
    setSelectedAddress((prev) => {
      if (prev && addresses.some((a) => a.id === prev)) return prev;
      return preferred;
    });
  }, [addresses]);

  useEffect(() => {
    if (!paymentMethods.length) return;
    const available = paymentMethods.filter((p) => isPaymentMethodAvailable(p));
    const preferred = available.find((p) => p.isDefault)?.id ?? available[0]?.id ?? '';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- escolhe o pagamento preferido quando a lista da API carrega
    setSelectedPayment((prev) => {
      if (prev && available.some((p) => p.id === prev)) return prev;
      return preferred;
    });
  }, [paymentMethods]);

  const discount = calculateDiscount(subtotal, appliedCoupon);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, backgroundColor: colors.background },
        kb: { flex: 1 },
        scrollContent: {
          flexGrow: 1,
          paddingHorizontal: spacing.gutter,
          paddingTop: spacing.md,
          paddingBottom: spacing.xl,
        },
        heroCard: {
          backgroundColor: colors.primary[100],
          borderRadius: 28,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: colors.secondary[100],
          marginBottom: spacing.md,
        },
        kicker: {
          ...typography.labelCaps,
          color: colors.primary[600],
        },
        title: {
          marginTop: spacing.xs,
          ...typography.h2,
          color: colors.onSurface,
        },
        subtitle: {
          marginTop: spacing.sm,
          ...typography.bodySm,
          color: colors.neutral[700],
        },
        sectionCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 24,
          padding: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          marginBottom: spacing.md,
        },
        sectionHeader: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: spacing.sm,
        },
        sectionTitle: {
          ...typography.h3,
          color: colors.onSurface,
          marginBottom: spacing.sm,
        },
        sectionAction: {
          ...typography.bodySm,
          fontWeight: '700',
          color: colors.primary[500],
        },
        addressOptions: { gap: spacing.md, marginBottom: spacing.md },
        addressItem: {
          flexDirection: 'row',
          alignItems: 'flex-start',
          padding: spacing.md,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.neutral[200],
          backgroundColor: colors.neutral[50],
          gap: spacing.md,
          minHeight: 48,
        },
        addressItemSelected: {
          borderColor: colors.primary[500],
          backgroundColor: colors.primary[50],
        },
        addressLabel: {
          ...typography.labelLg,
          color: colors.onSurface,
        },
        addressDetails: {
          ...typography.bodySm,
          color: colors.neutral[600],
          marginTop: 2,
        },
        itemsList: { gap: spacing.sm },
        itemRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingVertical: spacing.sm,
          borderBottomWidth: 1,
          borderBottomColor: colors.surfaceVariant,
        },
        itemQty: {
          ...typography.bodySm,
          color: colors.neutral[600],
          fontWeight: '600',
        },
        itemContent: { flex: 1 },
        itemName: {
          ...typography.bodySm,
          fontWeight: '700',
          color: colors.onSurface,
        },
        itemPrice: {
          ...typography.bodySm,
          fontWeight: '800',
          color: colors.secondary[500],
          marginTop: 2,
        },
        paymentOptions: { gap: spacing.sm },
        paymentItem: {
          flexDirection: 'row',
          alignItems: 'center',
          padding: spacing.md,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.neutral[200],
          backgroundColor: colors.neutral[50],
          gap: spacing.md,
          minHeight: 52,
        },
        paymentItemSelected: {
          borderColor: colors.primary[500],
          backgroundColor: colors.primary[50],
        },
        paymentLabel: {
          ...typography.bodySm,
          fontWeight: '600',
          color: colors.neutral[900],
        },
        paymentSubtitle: {
          ...typography.bodySm,
          fontSize: 12,
          color: colors.neutral[600],
          marginTop: 4,
        },
        couponRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
        couponInputWrap: { flex: 1 },
        summaryCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 24,
          padding: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          marginBottom: spacing.lg,
        },
        summaryRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingVertical: spacing.xs,
        },
        summaryLabel: {
          ...typography.bodySm,
          color: colors.neutral[700],
        },
        summaryValue: {
          ...typography.bodySm,
          fontWeight: '700',
          color: colors.onSurface,
        },
        freeDelivery: { color: colors.primary[500] },
        divider: {
          height: 1,
          backgroundColor: colors.surfaceVariant,
          marginVertical: spacing.sm,
        },
        totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
        totalLabel: {
          ...typography.h3,
          fontWeight: '800',
          color: colors.onSurface,
        },
        totalValue: {
          ...typography.priceDisplay,
          fontSize: 22,
          color: colors.secondary[500],
        },
        footerBar: {
          paddingHorizontal: spacing.gutter,
          paddingTop: spacing.sm,
          borderTopWidth: 1,
          borderTopColor: colors.surfaceVariant,
          backgroundColor: colors.background,
        },
        discountApplied: {
          ...typography.bodySm,
          marginTop: spacing.xs,
        },
        discountValue: {
          ...typography.bodySm,
          fontWeight: '600',
        },
        emptyContainer: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.md,
          paddingVertical: spacing.xxl,
        },
        emptyTitle: {
          ...typography.h3,
          color: colors.onSurface,
        },
        emptyText: {
          ...typography.bodySm,
          textAlign: 'center',
          color: colors.neutral[700],
          paddingHorizontal: spacing.lg,
        },
        loadingHint: {
          ...typography.bodySm,
          color: colors.neutral[500],
          marginBottom: spacing.sm,
        },
      }),
    [colors],
  );

  const hasItems = items.length > 0;

  const currentAddress = addresses.find((a) => a.id === selectedAddress);
  const currentPayment = paymentMethods.find((p) => p.id === selectedPayment);

  // Taxa de entrega: a zona que contém o endereço sobrepõe-se à taxa base do
  // restaurante (a mesma regra que o backend aplica ao criar o pedido — o
  // servidor é a fonte de verdade; aqui é só exibição). A regra local antiga
  // (`subtotal > 25 ? 0 : 5.9`) foi removida porque divergia do cobrado.
  const {
    data: checkoutRestaurant,
    isLoading: restaurantLoading,
    error: restaurantError,
    refetch: refetchRestaurant,
  } = useGetRestaurantByIdQuery(cartRestaurantId ?? '', { skip: !cartRestaurantId });
  const addressCoords =
    currentAddress &&
    Number.isFinite(currentAddress.latitude) &&
    Number.isFinite(currentAddress.longitude)
      ? { lat: currentAddress.latitude, lng: currentAddress.longitude }
      : null;
  const { data: zoneLookup } = useGetDeliveryZoneLookupQuery(addressCoords ?? { lat: 0, lng: 0 }, {
    skip: !addressCoords,
  });
  const deliveryZone = addressCoords ? (zoneLookup?.zone ?? null) : null;
  const restaurantFee =
    checkoutRestaurant && Number.isFinite(Number(checkoutRestaurant.deliveryFee))
      ? Number(checkoutRestaurant.deliveryFee)
      : null;
  // null = ainda a carregar a taxa real; o confirmar fica desativado.
  // Se o lookup da zona falhar, vale a taxa do restaurante (melhor esforço de
  // exibição; o backend aplica sempre a regra correta).
  const deliveryFee = deliveryZone ? deliveryZone.fee : restaurantFee;
  const total = subtotal + (deliveryFee ?? 0) - discount;

  function paymentSubtitle(method: PaymentMethod) {
    if (!isPaymentMethodAvailable(method)) return 'Em breve';
    const descriptions: Record<string, string> = {
      paypay: 'Carteira digital BFA - Confirmação com PIN',
      multicaixa_express: 'Referência para pagamento em ATM',
      unitel_money: 'Carteira digital Unitel',
      facipay: 'Pagamento direto via app FaciPay',
    };
    return descriptions[method.type] || method.label;
  }

  const handleApplyCoupon = async () => {
    Keyboard.dismiss();
    if (!couponCode.trim()) return;
    const code = couponCode.trim().toUpperCase();

    try {
      const data = await validateCouponMutation({ codigo: code, subtotal }).unwrap();
      if (!data.valido) {
        setCouponError(data.mensagem ?? 'Cupão inválido ou expirado');
        return;
      }
      dispatch(
        addCoupon({
          id: code,
          code,
          description: data.mensagem,
          discountType: data.tipo === 'percentual' ? 'percentage' : 'fixed',
          discountValue:
            data.tipo === 'percentual' && subtotal > 0
              ? Math.round((data.desconto / subtotal) * 100)
              : data.desconto,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          isActive: true,
          usageCount: 0,
        }),
      );
      dispatch(applyCoupon(code));
      setCouponError('');
      setCouponCode('');
      return;
    } catch {
      setCouponError('Não foi possível validar o cupão. Verifique a ligação e tente novamente.');
    }
  };

  const handleRemoveCoupon = () => {
    dispatch(removeCoupon());
    setCouponError('');
  };

  type SubmitResult = {
    remoteId?: string;
    error?: OrderMutationError;
    fatal?: boolean;
  };

  const doSubmitOrder = useCallback(
    async (retrying = false): Promise<SubmitResult> => {
      if (!currentAddress?.id || !currentPayment) {
        const validation: OrderMutationError = {
          type: 'VALIDATION_ERROR',
          message: 'Selecione endereço e método de pagamento.',
        };
        setOrderError(validation);
        return { error: validation, fatal: true };
      }
      let idempotencyKey = retryPayloadRef.current?.idempotencyKey;
      if (!retrying || !idempotencyKey) {
        idempotencyKey = Crypto.randomUUID();
      }

      if (!cartRestaurantId) {
        const validation: OrderMutationError = {
          type: 'VALIDATION_ERROR',
          message:
            'O carrinho não tem restaurante associado. Volte e escolha os produtos novamente.',
        };
        setOrderError(validation);
        return { error: validation, fatal: true };
      }

      const payload = {
        restaurantId: cartRestaurantId,
        items: items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
        addressId: currentAddress.id,
        // Contrato do backend (CreateOrderDto): cupom por `cupomCodigo`, sem
        // campo paymentMethod — o pagamento acontece nos pushes MCX depois.
        ...(appliedCoupon ? { cupomCodigo: appliedCoupon.code } : {}),
        // Telefone dos pushes MCX (só produtos+entrega, sem taxas). Sem
        // telefone, o push fica por gerar até o cliente o indicar.
        ...(currentPayment.type === 'multicaixa_express' && paymentPhone.length === 9
          ? { paymentPhone: `+244${paymentPhone}` }
          : {}),
      };

      retryPayloadRef.current = { payload, idempotencyKey };
      setOrderError(null);

      try {
        const data = await submitMutation.mutateAsync({
          body: payload,
          idempotencyKey,
        });
        const remoteOrder =
          data && typeof data === 'object' && 'order' in data
            ? (data as { order?: { id?: unknown } }).order
            : data;
        const remoteId =
          remoteOrder && typeof remoteOrder === 'object' && 'id' in remoteOrder
            ? String((remoteOrder as { id: unknown }).id)
            : undefined;
        if (!remoteId) throw new Error('Resposta do servidor sem identificador do pedido.');
        return { remoteId };
      } catch (error) {
        const classified = classifyOrderError(error);
        if (classified.type !== 'VALIDATION_ERROR' && classified.type !== 'CONFLICT_ERROR') {
          Sentry.captureException(error);
        }
        setOrderError(classified);
        const fatal =
          classified.type === 'VALIDATION_ERROR' || classified.type === 'CONFLICT_ERROR';
        return { error: classified, fatal };
      }
    },
    [currentAddress, currentPayment, cartRestaurantId, items, submitMutation, appliedCoupon],
  );

  const handleConfirmOrder = async () => {
    if (
      !hasItems ||
      !currentAddress ||
      !currentPayment ||
      submitMutation.isPending ||
      deliveryFee == null
    )
      return;
    setRetryCount(0);
    retryPayloadRef.current = null;
    const result = await doSubmitOrder(false);
    if (result.error || !result.remoteId) return;
    const order = buildOrderSnapshot({
      items,
      address: currentAddress,
      payment: currentPayment,
      subtotal,
      deliveryFee,
      discount,
      total,
      orderId: result.remoteId,
    });
    dispatch(addOrder(order));
    dispatch(clearCart());
    await notifyOrderConfirmed(order.id, 'Restaurante');
    // Sem pagamento imediato: o push 1 (produtos) é gerado quando o
    // restaurante confirmar; a taxa de entrega cobra-se no fim (push 2).
    router.push('/(tabs)/rastreamento');
  };

  const handleRetry = async () => {
    if (
      !retryPayloadRef.current ||
      !currentAddress ||
      !currentPayment ||
      submitMutation.isPending ||
      deliveryFee == null
    )
      return;
    setRetryCount((prev) => prev + 1);
    const result = await doSubmitOrder(true);
    if (result.error || !result.remoteId) return;
    const order = buildOrderSnapshot({
      items,
      address: currentAddress,
      payment: currentPayment,
      subtotal,
      deliveryFee,
      discount,
      total,
      orderId: result.remoteId,
    });
    dispatch(addOrder(order));
    dispatch(clearCart());
    await notifyOrderConfirmed(order.id, 'Restaurante');
    router.push('/(tabs)/rastreamento');
  };

  const confirming = submitMutation.isPending;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <Header title="Checkout" showBack onBackPress={() => router.back()} />

      <KeyboardAvoidingView
        style={styles.kb}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          scrollEnabled={!confirming}
        >
          {!hasItems ? (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="cart-outline" size={48} color={colors.neutral[300]} />
              <Text style={styles.emptyTitle}>Carrinho vazio</Text>
              <Text style={styles.emptyText}>
                Adicione itens no restaurante para fazer checkout.
              </Text>
              <Button title="Voltar ao restaurante" onPress={() => router.back()} />
            </View>
          ) : (
            <>
              {addressesLoading ? (
                <Text style={styles.loadingHint}>A carregar endereços…</Text>
              ) : null}

              <View style={styles.heroCard}>
                <Text style={styles.kicker}>Finalize a sua compra</Text>
                <Text style={styles.title}>Revise e confirme</Text>
                <Text style={styles.subtitle}>
                  Verifique os seus itens, o endereço e o método de pagamento.
                </Text>
              </View>

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Endereço de Entrega</Text>
                  <TouchableOpacity
                    onPress={() => router.push('/endereco')}
                    hitSlop={ROW_HIT_SLOP}
                    disabled={confirming}
                  >
                    <Text style={styles.sectionAction}>Gerir</Text>
                  </TouchableOpacity>
                </View>
                {addressesLoading ? (
                  <Text style={styles.loadingHint}>A carregar endereços…</Text>
                ) : addresses.length === 0 ? (
                  <View style={{ gap: spacing.sm }}>
                    <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>
                      Ainda não tem endereços guardados. Adicione um para prosseguir.
                    </Text>
                    <Button
                      title="Adicionar endereço"
                      onPress={() => router.push('/endereco')}
                      variant="secondary"
                    />
                  </View>
                ) : (
                  <View style={styles.addressOptions}>
                    {addresses.map((address) => (
                      <Pressable
                        key={address.id}
                        hitSlop={ROW_HIT_SLOP}
                        disabled={confirming}
                        onPress={() => setSelectedAddress(address.id)}
                        style={[
                          styles.addressItem,
                          selectedAddress === address.id && styles.addressItemSelected,
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={
                            selectedAddress === address.id ? 'radiobox-marked' : 'radiobox-blank'
                          }
                          size={22}
                          color={
                            selectedAddress === address.id
                              ? colors.primary[500]
                              : colors.neutral[300]
                          }
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.addressLabel}>{address.label}</Text>
                          <Text style={styles.addressDetails}>
                            {address.address}, {address.neighborhood}, {address.city}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
                {addressesError ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.sm,
                      marginTop: spacing.sm,
                    }}
                  >
                    <Text style={{ ...typography.bodySm, color: colors.error, flex: 1 }}>
                      Falha ao carregar os seus endereços.
                    </Text>
                    <TouchableOpacity onPress={() => refetchAddresses()}>
                      <Text style={{ color: colors.primary[500], fontWeight: '700' }}>
                        Tentar novamente
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Itens do Pedido</Text>
                <View style={styles.itemsList}>
                  {items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <Text style={styles.itemQty}>{item.quantity}x</Text>
                      <View style={styles.itemContent}>
                        <Text style={styles.itemName}>{item.title}</Text>
                        <Text style={styles.itemPrice}>
                          {formatPrice(item.price * item.quantity)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Método de Pagamento</Text>
                  <TouchableOpacity
                    onPress={() => router.push('/payment-methods')}
                    hitSlop={ROW_HIT_SLOP}
                    disabled={confirming}
                  >
                    <Text style={styles.sectionAction}>Gerir</Text>
                  </TouchableOpacity>
                </View>
                {paymentMethods.length === 0 ? (
                  <Button
                    title="Adicionar método de pagamento"
                    onPress={() => router.push('/payment-methods')}
                    disabled={confirming}
                  />
                ) : (
                  <View style={styles.paymentOptions}>
                    {paymentMethods.map((method) => {
                      const available = isPaymentMethodAvailable(method);
                      const isSelected = available && selectedPayment === method.id;
                      return (
                        <Pressable
                          key={method.id}
                          hitSlop={ROW_HIT_SLOP}
                          disabled={confirming || !available}
                          onPress={() => setSelectedPayment(method.id)}
                          accessibilityRole="radio"
                          aria-checked={isSelected}
                          accessibilityLabel={
                            available ? method.label : `${method.label} — em breve`
                          }
                          style={[
                            styles.paymentItem,
                            isSelected && styles.paymentItemSelected,
                            !available && { opacity: 0.55 },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={isSelected ? 'radiobox-marked' : 'radiobox-blank'}
                            size={22}
                            color={isSelected ? colors.primary[500] : colors.neutral[300]}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.paymentLabel}>{method.label}</Text>
                            <Text style={styles.paymentSubtitle}>{paymentSubtitle(method)}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                    {currentPayment?.type === 'multicaixa_express' ? (
                      <View style={{ marginTop: spacing.sm, gap: 4 }}>
                        <Text style={{ ...typography.labelLg, color: colors.neutral[700] }}>
                          Telemóvel MCX Express
                        </Text>
                        <Input
                          placeholder="923456789"
                          value={paymentPhone}
                          onChangeText={(text) => {
                            setPhoneTouched(true);
                            setPaymentPhone(text.replace(/[^0-9]/g, '').slice(0, 9));
                          }}
                          keyboardType="numeric"
                          maxLength={9}
                          icon="cellphone"
                        />
                        <Text style={{ ...typography.bodySm, color: colors.neutral[500] }}>
                          Os dois pagamentos (produtos e entrega) chegam a este número.
                        </Text>
                      </View>
                    ) : null}
                  </View>
                )}
              </View>

              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Código de Desconto</Text>
                <View style={styles.couponRow}>
                  <View style={styles.couponInputWrap}>
                    <Input
                      placeholder="Inserir código"
                      value={couponCode}
                      onChangeText={setCouponCode}
                      icon="ticket-percent"
                      iconPosition="left"
                      disabled={confirming}
                      onSubmitEditing={handleApplyCoupon}
                      returnKeyType="send"
                    />
                  </View>
                  <View style={{ paddingTop: 4 }}>
                    <Button
                      title="Aplicar"
                      onPress={handleApplyCoupon}
                      variant="secondary"
                      size="small"
                      disabled={confirming}
                    />
                  </View>
                </View>
                {couponError ? (
                  <Text style={[styles.discountApplied, { color: colors.error }]}>
                    {couponError}
                  </Text>
                ) : null}
                {appliedCoupon ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.sm,
                      marginTop: spacing.xs,
                    }}
                  >
                    <Text style={[styles.discountApplied, { color: colors.primary[500] }]}>
                      ✓ {appliedCoupon.description} (- {formatPrice(discount)})
                    </Text>
                    <TouchableOpacity
                      onPress={handleRemoveCoupon}
                      hitSlop={ROW_HIT_SLOP}
                      disabled={confirming}
                    >
                      <MaterialCommunityIcons name="close-circle" size={18} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              <View style={styles.summaryCard}>
                {restaurantError && !restaurantLoading && cartRestaurantId ? (
                  <View style={{ marginBottom: spacing.sm }}>
                    <Text
                      style={{ ...typography.bodySm, color: colors.error, textAlign: 'center' }}
                    >
                      Não foi possível carregar a taxa de entrega.
                    </Text>
                    <Text
                      onPress={() => refetchRestaurant()}
                      style={{
                        ...typography.bodySm,
                        color: colors.primary[500],
                        textAlign: 'center',
                        fontWeight: '700',
                      }}
                    >
                      Tentar de novo
                    </Text>
                  </View>
                ) : null}
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Entrega</Text>
                  {deliveryFee == null ? (
                    <Text style={styles.summaryValue}>A calcular…</Text>
                  ) : (
                    <Text style={[styles.summaryValue, deliveryFee === 0 && styles.freeDelivery]}>
                      {deliveryFee === 0 ? 'Grátis' : formatPrice(deliveryFee)}
                      {deliveryZone ? ` · ${deliveryZone.name}` : ''}
                    </Text>
                  )}
                </View>
                {discount > 0 ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Desconto</Text>
                    <Text style={[styles.summaryValue, styles.discountValue]}>
                      - {formatPrice(discount)}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.divider} />
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>{formatPrice(total)}</Text>
                </View>
                <Text
                  style={{
                    ...typography.bodySm,
                    color: colors.neutral[500],
                    marginTop: spacing.xs,
                    textAlign: 'center',
                  }}
                >
                  Sem taxas: paga os produtos após a confirmação do restaurante e a entrega no fim,
                  por Multicaixa Express.
                </Text>
              </View>
            </>
          )}
        </ScrollView>

        {hasItems && paymentMethods.length > 0 ? (
          <SafeAreaView edges={['bottom']} style={styles.footerBar}>
            {orderError ? (
              <View style={{ gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.sm,
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.md,
                    backgroundColor:
                      orderError.type === 'VALIDATION_ERROR'
                        ? colors.neutral[100]
                        : colors.secondary[100],
                    borderRadius: 12,
                  }}
                >
                  <MaterialCommunityIcons
                    name={orderError.type === 'VALIDATION_ERROR' ? 'alert-circle' : 'alert'}
                    size={20}
                    color={orderError.type === 'VALIDATION_ERROR' ? colors.error : colors.warning}
                  />
                  <Text
                    style={{
                      flex: 1,
                      ...typography.bodySm,
                      color:
                        orderError.type === 'VALIDATION_ERROR' ? colors.error : colors.neutral[700],
                    }}
                  >
                    {orderError.message}
                  </Text>
                </View>

                {orderError.type !== 'VALIDATION_ERROR' && orderError.type !== 'CONFLICT_ERROR' && (
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Button
                        title={`Tentar novamente${retryCount ? ` (${retryCount})` : ''}`}
                        onPress={handleRetry}
                        loading={submitMutation.isPending}
                        variant="secondary"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        title="Alterar dados"
                        onPress={() => setOrderError(null)}
                        disabled={submitMutation.isPending}
                        variant="ghost"
                      />
                    </View>
                  </View>
                )}

                {(orderError.type === 'VALIDATION_ERROR' ||
                  orderError.type === 'CONFLICT_ERROR') && (
                  <Button
                    title="Corrigir dados"
                    onPress={() => setOrderError(null)}
                    variant="ghost"
                  />
                )}
              </View>
            ) : (
              <Button
                title={confirming ? 'A processar…' : 'Confirmar pedido'}
                onPress={handleConfirmOrder}
                disabled={confirming || !currentAddress || !currentPayment}
                loading={confirming}
              />
            )}
            {orderError &&
            orderError.type !== 'VALIDATION_ERROR' &&
            orderError.type !== 'CONFLICT_ERROR' ? (
              <Text
                style={{
                  ...typography.bodySm,
                  color: colors.neutral[500],
                  marginTop: spacing.sm,
                  textAlign: 'center',
                }}
              >
                O carrinho foi preservado. Use a mesma tentativa para evitar duplicação
                (idempotência).
              </Text>
            ) : null}
          </SafeAreaView>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
