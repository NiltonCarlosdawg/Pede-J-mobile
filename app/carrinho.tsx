import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Header } from '../src/components/ui/Header';
import { useAppDispatch, useAppSelector } from '../src/store';
import { decrementItem, incrementItem } from '../src/store/cartSlice';
import {
  selectCartItems,
  selectCartRestaurantId,
  selectCartSubtotal,
} from '../src/store/cartSelectors';
import { spacing, formatPrice, typography } from '../src/theme';
import { useTheme } from '../src/hooks/useTheme';
import { useGetAddressesQuery, useGetRestaurantByIdQuery } from '../src/hooks/useApi';
import type { Address } from '../src/types';

export default function CarrinhoScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const cartRestaurantId = useAppSelector(selectCartRestaurantId);
  const { colors } = useTheme();

  // Endereços reais do utilizador (antes era um endereço fixo "Rua das Flores").
  const { data: apiAddresses, isFetching: addressesLoading } = useGetAddressesQuery();
  const addresses: Address[] = useMemo(() => {
    if (Array.isArray(apiAddresses)) return apiAddresses as unknown as Address[];
    if (Array.isArray((apiAddresses as any)?.data)) return (apiAddresses as any).data as Address[];
    return [];
  }, [apiAddresses]);
  const deliveryAddress = useMemo(
    () => addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses],
  );

  // Taxa de entrega real do restaurante do carrinho (antes dizia sempre "Grátis").
  const { data: restaurantData } = useGetRestaurantByIdQuery(cartRestaurantId ?? '', {
    skip: !cartRestaurantId || items.length === 0,
  });
  const restaurant = restaurantData ?? null;
  const deliveryFee: number = restaurant?.deliveryFee ?? 0;
  const total = subtotal + deliveryFee;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background, paddingBottom: spacing.md },
        content: { flex: 1, paddingHorizontal: spacing.gutter },
        emptyState: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: spacing.xxl * 2,
        },
        emptyIcon: { marginBottom: spacing.md, opacity: 0.5 },
        emptyTitle: { ...typography.h3, color: colors.onSurface, marginBottom: spacing.sm },
        emptyText: {
          ...typography.bodySm,
          color: colors.neutral[500],
          textAlign: 'center',
          marginBottom: spacing.lg,
        },
        itemCard: {
          flexDirection: 'row',
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 20,
          padding: spacing.sm,
          marginBottom: spacing.sm,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        itemImage: {
          width: 80,
          height: 80,
          borderRadius: 16,
          backgroundColor: colors.surfaceContainer,
        },
        itemImagePlaceholder: {
          alignItems: 'center',
          justifyContent: 'center',
        },
        itemInfo: { flex: 1, marginLeft: spacing.sm, justifyContent: 'center' },
        itemName: { ...typography.labelLg, color: colors.onSurface, marginBottom: 4 },
        itemPrice: {
          ...typography.bodySm,
          fontWeight: '600',
          color: colors.primary[500],
          marginBottom: spacing.sm,
        },
        itemControls: { flexDirection: 'row', alignItems: 'center' },
        quantityButton: {
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors.surfaceContainer,
          alignItems: 'center',
          justifyContent: 'center',
        },
        quantityText: {
          ...typography.labelLg,
          color: colors.onSurface,
          marginHorizontal: spacing.md,
        },
        subtotalCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 24,
          padding: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        subtotalRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginBottom: spacing.sm,
        },
        subtotalLabel: { ...typography.bodySm, color: colors.neutral[700] },
        subtotalValue: { ...typography.labelLg, color: colors.onSurface },
        totalRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginTop: spacing.sm,
          paddingTop: spacing.sm,
          borderTopWidth: 1,
          borderTopColor: colors.surfaceVariant,
        },
        totalLabel: { ...typography.h3, color: colors.onSurface },
        totalValue: { ...typography.h3, fontWeight: '800', color: colors.primary[500] },
        checkoutButton: {
          backgroundColor: colors.primary[500],
          paddingVertical: spacing.md,
          borderRadius: 20,
          alignItems: 'center',
          marginTop: spacing.md,
        },
        checkoutText: { ...typography.labelLg, fontWeight: '800', color: colors.white },
        bottomSpacer: { height: 100 },
        addressCard: {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 16,
          padding: spacing.md,
          marginBottom: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        addressIcon: {
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: colors.primary[100],
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: spacing.sm,
        },
        addressContent: { flex: 1 },
        addressLabel: { ...typography.labelCaps, color: colors.neutral[500], marginBottom: 2 },
        address: { ...typography.bodySm, fontWeight: '600', color: colors.onSurface },
        addressNeighborhood: { ...typography.bodySm, color: colors.neutral[500] },
        changeButton: {
          minHeight: 44,
          justifyContent: 'center',
          paddingHorizontal: spacing.sm,
        },
        changeButtonText: { ...typography.labelLg, color: colors.primary[500] },
        itemsSection: { gap: spacing.sm },
        itemContent: { flex: 1, justifyContent: 'center' },
        itemFooter: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: spacing.sm,
        },
        quantityControl: { flexDirection: 'row', alignItems: 'center' },
        addMoreButton: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: spacing.md,
          gap: spacing.sm,
        },
        addMoreText: { ...typography.labelLg, color: colors.primary[500] },
        emptyButton: {
          backgroundColor: colors.primary[500],
          paddingVertical: spacing.sm + 4,
          paddingHorizontal: spacing.lg,
          borderRadius: 16,
        },
        emptyButtonText: { ...typography.labelLg, fontWeight: '700', color: colors.white },
        summaryCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 24,
          padding: spacing.md,
          marginTop: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        summaryTitle: { ...typography.labelLg, color: colors.onSurface, marginBottom: spacing.sm },
        summaryRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginBottom: spacing.sm,
        },
        summaryLabel: { ...typography.bodySm, color: colors.neutral[500] },
        summaryValue: { ...typography.bodySm, fontWeight: '700', color: colors.onSurface },
        freeDelivery: { color: colors.success },
        divider: { height: 1, backgroundColor: colors.surfaceVariant, marginVertical: spacing.sm },
        checkoutContainer: {
          paddingHorizontal: spacing.gutter,
          paddingBottom: spacing.lg,
          backgroundColor: colors.background,
        },
      }),
    [colors],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Meu Carrinho" />

      <ScrollView showsVerticalScrollIndicator={false} style={styles.content}>
        <View style={styles.addressCard}>
          <View style={styles.addressIcon}>
            <MaterialCommunityIcons name="map-marker" size={20} color={colors.primary[500]} />
          </View>
          <View style={styles.addressContent}>
            <Text style={styles.addressLabel}>ENTREGAR EM</Text>
            {addressesLoading && !deliveryAddress ? (
              <Text style={styles.addressNeighborhood}>A carregar endereço…</Text>
            ) : deliveryAddress ? (
              <>
                <Text style={styles.address} numberOfLines={1}>
                  {deliveryAddress.address}
                </Text>
                <Text style={styles.addressNeighborhood} numberOfLines={1}>
                  {[deliveryAddress.neighborhood, deliveryAddress.city]
                    .filter(Boolean)
                    .join(', ')}
                </Text>
              </>
            ) : (
              <Text style={styles.addressNeighborhood}>Ainda sem endereço escolhido</Text>
            )}
          </View>
          <TouchableOpacity
            onPress={() => router.push('/endereco')}
            style={styles.changeButton}
            accessibilityRole="button"
            accessibilityLabel={
              deliveryAddress ? 'Trocar endereço de entrega' : 'Escolher endereço de entrega'
            }
          >
            <Text style={styles.changeButtonText}>
              {deliveryAddress ? 'Trocar' : 'Escolher'}
            </Text>
          </TouchableOpacity>
        </View>

        {items.length ? (
          <View style={styles.itemsSection}>
            {items.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                {item.image ? (
                  <Image source={{ uri: item.image }} style={styles.itemImage} />
                ) : (
                  <View style={[styles.itemImage, styles.itemImagePlaceholder]}>
                    <MaterialCommunityIcons
                      name="food-outline"
                      size={28}
                      color={colors.neutral[500]}
                    />
                  </View>
                )}
                <View style={styles.itemContent}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={styles.itemFooter}>
                    <Text style={styles.itemPrice}>{formatPrice(item.price)}</Text>
                    <View style={styles.quantityControl}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => dispatch(decrementItem(item.id))}
                        accessibilityRole="button"
                        accessibilityLabel={`Diminuir quantidade de ${item.title}`}
                      >
                        <MaterialCommunityIcons
                          name="minus"
                          size={18}
                          color={colors.primary[500]}
                        />
                      </TouchableOpacity>
                      <Text
                        style={styles.quantityText}
                        accessibilityLabel={`Quantidade: ${item.quantity}`}
                      >
                        {item.quantity}
                      </Text>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => dispatch(incrementItem(item.id))}
                        accessibilityRole="button"
                        accessibilityLabel={`Aumentar quantidade de ${item.title}`}
                      >
                        <MaterialCommunityIcons name="plus" size={18} color={colors.primary[500]} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>
            ))}

            <TouchableOpacity
              style={styles.addMoreButton}
              onPress={() => router.push('/(tabs)/restaurantes')}
            >
              <MaterialCommunityIcons name="plus-circle" size={20} color={colors.primary[500]} />
              <Text style={styles.addMoreText}>Adicionar mais itens</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons
                name="shopping-outline"
                size={32}
                color={colors.primary[500]}
              />
            </View>
            <Text style={styles.emptyTitle}>O carrinho está vazio</Text>
            <Text style={styles.emptyText}>
              Explore os restaurantes e adicione pratos para continuar.
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => router.push('/(tabs)/restaurantes')}
            >
              <Text style={styles.emptyButtonText}>Ver restaurantes</Text>
            </TouchableOpacity>
          </View>
        )}

        {items.length > 0 && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Resumo do Pedido</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Taxa de Entrega</Text>
            <Text
              style={[styles.summaryValue, deliveryFee === 0 && styles.freeDelivery]}
            >
              {deliveryFee === 0 ? 'Grátis' : formatPrice(deliveryFee)}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(total)}</Text>
          </View>
          </View>
        )}
      </ScrollView>

      {items.length > 0 && (
        <View style={styles.checkoutContainer}>
          <TouchableOpacity
            style={styles.checkoutButton}
            onPress={() => router.push('/checkout')}
            accessibilityRole="button"
            accessibilityLabel={`Finalizar pedido, total ${formatPrice(total)}`}
          >
            <Text style={styles.checkoutText}>Finalizar Pedido</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}
