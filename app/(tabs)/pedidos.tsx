import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Header } from '../../src/components/ui/Header';
import { useAppDispatch, useAppSelector } from '../../src/store';
import {
  selectOrders,
  loadOrders,
  remoteToSnapshot,
  type Order,
} from '../../src/store/ordersSlice';
import { selectRatingByOrder, selectDriverRatingByOrder } from '../../src/store/ratingsSlice';
import { useGetOrdersQuery } from '../../src/hooks/useApi';
import { spacing, formatPrice, typography } from '../../src/theme';
import { useTheme } from '../../src/hooks/useTheme';

const STATUS_CONFIG = {
  pending: { label: 'Aguarda restaurante', icon: 'clock-outline', color: '#9E9E9E' },
  confirmed: { label: 'Confirmado', icon: 'check', color: '#2196F3' },
  preparing: { label: 'Preparando', icon: 'chef-hat', color: '#fbac1d' },
  ready: { label: 'Pronto', icon: 'package-variant', color: '#4CAF50' },
  delivering: { label: 'Em entrega', icon: 'truck-delivery', color: '#2196F3' },
  delivered: { label: 'Entregue', icon: 'check-circle', color: '#4CAF50' },
  cancelled: { label: 'Cancelado', icon: 'close-circle', color: '#BA1A1A' },
};

const ROW_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const PAGE_SIZE = 10;

function OrderItemCard({
  order,
  isActive,
  themeColors,
  styles,
  router,
}: {
  order: Order;
  isActive: boolean;
  themeColors: any;
  styles: any;
  router: any;
}) {
  const hasDriverRating = useAppSelector((state) =>
    Boolean(selectDriverRatingByOrder(state, order.id)),
  );
  const hasOrderRating = useAppSelector((state) => Boolean(selectRatingByOrder(state, order.id)));
  const status = STATUS_CONFIG[order.status];

  return (
    <View style={[styles.orderCard, isActive && styles.activeCard]}>
      <View style={styles.orderHeader}>
        <Text style={styles.orderId}>Pedido #{order.id.slice(-4)}</Text>
        <View style={[styles.statusBadge, { backgroundColor: status.color + '20' }]}>
          <MaterialCommunityIcons name={status.icon as any} size={14} color={status.color} />
          <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>

      <View style={styles.orderItems}>
        {order.items.slice(0, 2).map((item, index) => (
          <Text key={index} style={styles.itemText}>
            {item.quantity}x {item.title}
          </Text>
        ))}
        {order.items.length > 2 && (
          <Text style={[styles.itemText, { color: themeColors.neutral[500] }]}>
            +{order.items.length - 2} itens
          </Text>
        )}
      </View>

      <View style={styles.orderFooter}>
        <Text style={styles.orderDate}>
          {new Date(order.createdAt).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
        <Text style={styles.orderTotal}>{formatPrice(order.total)}</Text>
      </View>

      {isActive && (
        <TouchableOpacity
          style={styles.trackButton}
          hitSlop={ROW_HIT_SLOP}
          onPress={() =>
            router.push({ pathname: '/(tabs)/rastreamento', params: { orderId: order.id } })
          }
        >
          <Text style={styles.trackButtonText}>Acompanhar</Text>
        </TouchableOpacity>
      )}
      {!isActive && order.status === 'delivered' && (
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
          {!hasDriverRating && (
            <TouchableOpacity
              style={[styles.trackButton, { backgroundColor: themeColors.primary[600], flex: 1 }]}
              hitSlop={ROW_HIT_SLOP}
              onPress={() =>
                router.push({ pathname: '/avaliacao-entregador', params: { orderId: order.id } })
              }
            >
              <Text style={styles.trackButtonText}>Avaliar entregador</Text>
            </TouchableOpacity>
          )}
          {!hasOrderRating && (
            <TouchableOpacity
              style={[styles.trackButton, { backgroundColor: themeColors.secondary[500], flex: 1 }]}
              hitSlop={ROW_HIT_SLOP}
              onPress={() => router.push({ pathname: '/avaliacao', params: { orderId: order.id } })}
            >
              <Text style={styles.trackButtonText}>Avaliar pedido</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

export default function OrdersScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const locallyAdded = useAppSelector(selectOrders);
  const ordersQuery = useGetOrdersQuery({ limit: 100 });
  const remoteSnapshot = useMemo(
    () => (ordersQuery.data?.data ?? []).map(remoteToSnapshot),
    [ordersQuery.data],
  );

  // Hidrata a slice com os pedidos do servidor: local (novo pedido) tem
  // prioridade; sem isto, ao reabrir a app o histórico aparecia vazio.
  useEffect(() => {
    if (!remoteSnapshot.length) return;
    dispatch(loadOrders(remoteSnapshot));
    // Uma vez por arranque da query; refetch manual carrega de novo.
  }, [remoteSnapshot, dispatch]);

  const allOrders = useMemo(() => {
    const byId = new Map<string, Order>();
    for (const remote of remoteSnapshot) byId.set(remote.id, remote);
    for (const local of locallyAdded) byId.set(local.id, local);
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [remoteSnapshot, locallyAdded]);
  const { colors: themeColors } = useTheme();
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: themeColors.background },
        content: { flex: 1, paddingHorizontal: spacing.gutter },
        emptyState: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: spacing.xxl,
        },
        emptyIcon: { marginBottom: spacing.md, opacity: 0.5 },
        emptyTitle: { ...typography.h3, color: themeColors.onSurface, marginBottom: spacing.sm },
        emptyText: {
          ...typography.bodySm,
          color: themeColors.neutral[500],
          textAlign: 'center',
          marginBottom: spacing.lg,
          paddingHorizontal: spacing.xl,
        },
        sectionTitle: {
          ...typography.h3,
          color: themeColors.onSurface,
          marginBottom: spacing.md,
          marginTop: spacing.lg,
        },
        orderCard: {
          backgroundColor: themeColors.surfaceContainerLowest,
          borderRadius: 20,
          padding: spacing.md,
          marginBottom: spacing.sm,
          borderWidth: 1,
          borderColor: themeColors.surfaceVariant,
        },
        activeCard: { borderColor: themeColors.primary[500], borderWidth: 2 },
        orderHeader: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: spacing.sm,
        },
        orderId: { ...typography.bodySm, fontWeight: '700', color: themeColors.neutral[500] },
        statusBadge: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: spacing.sm,
          paddingVertical: 4,
          borderRadius: 8,
        },
        statusText: { ...typography.labelCaps, fontWeight: '700' },
        orderItems: { marginBottom: spacing.sm },
        itemText: { ...typography.bodySm, color: themeColors.onSurface, marginBottom: 2 },
        orderFooter: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: spacing.sm,
          paddingTop: spacing.sm,
          borderTopWidth: 1,
          borderTopColor: themeColors.surfaceVariant,
        },
        orderDate: { ...typography.bodySm, color: themeColors.neutral[500] },
        orderTotal: { ...typography.labelLg, fontWeight: '800', color: themeColors.primary[500] },
        trackButton: {
          backgroundColor: themeColors.primary[500],
          paddingVertical: 8,
          paddingHorizontal: spacing.md,
          borderRadius: 12,
          marginTop: spacing.sm,
        },
        trackButtonText: { color: themeColors.white, ...typography.labelCaps, fontWeight: '700' },
        listContent: { paddingBottom: spacing.xl },
      }),
    [themeColors],
  );

  const activeOrders: Order[] = useMemo(
    () => allOrders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled'),
    [allOrders],
  );
  const pastOrders: Order[] = useMemo(
    () => allOrders.filter((o) => o.status === 'delivered' || o.status === 'cancelled'),
    [allOrders],
  );

  const sections = useMemo(() => {
    const result: { title: string; data: Order[]; isActive: boolean }[] = [];
    if (activeOrders.length > 0)
      result.push({ title: 'Em andamento', data: activeOrders, isActive: true });
    if (pastOrders.length > 0)
      result.push({ title: 'Histórico', data: pastOrders, isActive: false });
    return result;
  }, [activeOrders, pastOrders]);

  const flatData = useMemo(() => {
    const items: { type: 'header' | 'order'; title?: string; order?: Order; isActive?: boolean }[] =
      [];
    for (const section of sections) {
      items.push({ type: 'header', title: section.title });
      for (const order of section.data.slice(0, page * PAGE_SIZE)) {
        items.push({ type: 'order', order, isActive: section.isActive });
      }
    }
    return items;
  }, [sections, page]);

  const renderItem = useCallback(
    ({ item }: { item: (typeof flatData)[0] }) => {
      if (item.type === 'header') {
        return <Text style={styles.sectionTitle}>{item.title}</Text>;
      }

      return (
        <OrderItemCard
          order={item.order!}
          isActive={item.isActive!}
          themeColors={themeColors}
          styles={styles}
          router={router}
        />
      );
    },
    [styles, themeColors, router],
  );

  const keyExtractor = useCallback(
    (item: (typeof flatData)[0], index: number) =>
      item.type === 'header' ? `header-${item.title}` : item.order!.id,
    [],
  );

  const handleLoadMore = useCallback(() => {
    if (loadingMore) return;
    const totalVisible = flatData.filter((d) => d.type === 'order').length;
    if (totalVisible >= allOrders.length) return;
    setLoadingMore(true);
    setTimeout(() => {
      setPage((prev) => prev + 1);
      setLoadingMore(false);
    }, 300);
  }, [loadingMore, flatData, allOrders.length]);

  if (ordersQuery.isError) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Meus Pedidos" />
        <View style={styles.emptyState}>
          <MaterialCommunityIcons
            name="cloud-alert"
            size={64}
            color={themeColors.neutral[300]}
            style={styles.emptyIcon}
          />
          <Text style={styles.emptyTitle}>Pedidos indisponíveis</Text>
          <Text style={styles.emptyText}>
            Não foi possível aceder ao histórico. Verifica a ligação e tenta de novo.
          </Text>
          <TouchableOpacity
            style={{
              backgroundColor: themeColors.primary[500],
              paddingVertical: 12,
              paddingHorizontal: spacing.lg,
              borderRadius: 16,
            }}
            onPress={() => ordersQuery.refetch()}
          >
            <Text style={{ color: themeColors.white, fontSize: 16, fontWeight: '700' }}>
              Tentar novamente
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (allOrders.length === 0 && (ordersQuery.isFetching || locallyAdded.length === 0)) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Meus Pedidos" />
        {ordersQuery.isFetching ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color={themeColors.primary[500]} />
          </View>
        ) : (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="clipboard-text-outline"
              size={64}
              color={themeColors.neutral[300]}
              style={styles.emptyIcon}
            />
            <Text style={styles.emptyTitle}>Nenhum pedido ainda</Text>
            <Text style={styles.emptyText}>Faça seu primeiro pedido e ele aparecerá aqui.</Text>
            <TouchableOpacity
              style={{
                backgroundColor: themeColors.primary[500],
                paddingVertical: 12,
                paddingHorizontal: spacing.lg,
                borderRadius: 16,
              }}
              onPress={() => router.push('/(tabs)')}
            >
              <Text style={{ color: themeColors.white, fontSize: 16, fontWeight: '700' }}>
                Explorar restaurantes
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Meus Pedidos" />
      <FlatList
        data={flatData}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={[styles.content, styles.listContent]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: spacing.md, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={themeColors.primary[500]} />
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}
