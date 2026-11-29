import React, { useEffect, useMemo, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Button } from '../src/components/ui/Button';
import { useGetOrderByIdQuery } from '../src/hooks/useApi';
import { formatPrice, spacing } from '../src/theme';
import { shadowStyle } from '../src/utils/shadow';
import { useTheme } from '../src/hooks/useTheme';
import { useAppSelector } from '../src/store';
import { selectOrders } from '../src/store/ordersSlice';
import { playNewOrder } from '../src/utils/sounds';
import type { Order as RemoteOrder } from '../src/types';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Aguarda o restaurante',
  confirmed: 'Confirmado',
  preparing: 'Em preparo',
  ready: 'Pronto para sair',
  delivering: 'Em entrega',
  delivered: 'Entregue',
  cancelled: 'Cancelado',
};

export default function OrderSuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    orderId?: string;
    total?: string;
  }>();
  const { colors } = useTheme();
  const [scaleAnim] = useState(() => new Animated.Value(0));
  const [opacityAnim] = useState(() => new Animated.Value(0));
  const [checkmarkScale] = useState(() => new Animated.Value(0));
  const [textOpacity] = useState(() => new Animated.Value(0));
  const [buttonTranslate] = useState(() => new Animated.Value(50));
  const orders = useAppSelector(selectOrders);
  const readParam = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);
  const realOrderId = readParam(params.orderId);
  const orderTotal = Number(readParam(params.total));
  const order = orders.find((o) => o.id === realOrderId);

  // Detalhe real do pedido (o ecrã era "30-45 minutos/Preparando" fixo quando
  // aberto sem snapshot local — inventado). Só mostramos o que a API confirma.
  const { data: serverDetail } = useGetOrderByIdQuery(realOrderId ?? '', {
    skip: !realOrderId,
  });
  const serverOrder =
    (serverDetail as unknown as { order?: RemoteOrder } | undefined)?.order ?? null;
  const eta = serverOrder?.restaurant?.deliveryTime;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: colors.background,
        },
        content: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.lg,
        },
        circleContainer: {
          width: 160,
          height: 160,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.xl,
        },
        circleOuter: {
          ...StyleSheet.absoluteFill,
          borderRadius: 80,
          backgroundColor: colors.primary[100],
          opacity: 0.5,
          transform: [{ scale: 1.2 }],
        },
        circleInner: {
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: colors.primary[500],
          alignItems: 'center',
          justifyContent: 'center',
          ...shadowStyle({
            color: colors.primary[500],
            offsetY: 8,
            blur: 16,
            opacity: 0.3,
            elevation: 8,
          }),
        },
        checkmarkContainer: {
          position: 'absolute',
          alignItems: 'center',
          justifyContent: 'center',
        },
        textContainer: {
          alignItems: 'center',
          marginBottom: spacing.lg,
        },
        title: {
          fontSize: 28,
          fontWeight: '800',
          color: colors.onSurface,
          marginBottom: spacing.sm,
          textAlign: 'center',
        },
        subtitle: {
          fontSize: 16,
          color: colors.neutral[500],
          textAlign: 'center',
          marginBottom: spacing.sm,
          lineHeight: 22,
        },
        description: {
          fontSize: 14,
          color: colors.neutral[500],
          textAlign: 'center',
          lineHeight: 20,
        },
        orderCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 24,
          padding: spacing.lg,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          width: '100%',
          gap: spacing.md,
        },
        orderInfoRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
        },
        orderInfoContent: {
          flex: 1,
        },
        orderInfoLabel: {
          fontSize: 13,
          color: colors.neutral[500],
          marginBottom: 2,
        },
        orderInfoValue: {
          fontSize: 15,
          fontWeight: '700',
          color: colors.onSurface,
        },
        divider: {
          height: 1,
          backgroundColor: colors.surfaceVariant,
        },
        footer: {
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.lg,
          gap: spacing.md,
        },
        secondaryButton: {
          alignItems: 'center',
          paddingVertical: spacing.md,
        },
        secondaryButtonText: {
          fontSize: 16,
          fontWeight: '600',
          color: colors.neutral[500],
        },
      }),
    [colors],
  );

  useEffect(() => {
    playNewOrder();
    const animation = Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(checkmarkScale, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(buttonTranslate, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
  }, [scaleAnim, opacityAnim, checkmarkScale, textOpacity, buttonTranslate]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {/* Confetti / Celebration Circle */}
        <Animated.View
          style={[
            styles.circleContainer,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={styles.circleOuter} />
          <View style={styles.circleInner} />
          <Animated.View
            style={[styles.checkmarkContainer, { transform: [{ scale: checkmarkScale }] }]}
          >
            <MaterialCommunityIcons name="check-bold" size={64} color={colors.white} />
          </Animated.View>
        </Animated.View>

        {/* Success Text */}
        <Animated.View style={[styles.textContainer, { opacity: textOpacity }]}>
          <Text style={styles.title}>Pedido Confirmado!</Text>
          <Text style={styles.subtitle}>Seu pedido foi recebido e está sendo preparado.</Text>
          <Text style={styles.description}>
            Você receberá atualizações sobre o status do seu pedido em breve.
          </Text>
        </Animated.View>

        {/* Order Info Card — só com dados reais */}
        {Boolean(serverOrder || order || (Number.isFinite(orderTotal) && orderTotal > 0)) && (
          <Animated.View style={[styles.orderCard, { opacity: textOpacity }]}>
            {Boolean(eta) && (
              <>
                <View style={styles.orderInfoRow}>
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={20}
                    color={colors.primary[500]}
                  />
                  <View style={styles.orderInfoContent}>
                    <Text style={styles.orderInfoLabel}>Tempo estimado</Text>
                    <Text style={styles.orderInfoValue}>{eta}</Text>
                  </View>
                </View>
                <View style={styles.divider} />
              </>
            )}
            {serverOrder && (
              <>
                <View style={styles.orderInfoRow}>
                  <MaterialCommunityIcons
                    name="truck-delivery-outline"
                    size={20}
                    color={colors.primary[500]}
                  />
                  <View style={styles.orderInfoContent}>
                    <Text style={styles.orderInfoLabel}>Status</Text>
                    <Text style={styles.orderInfoValue}>
                      {STATUS_LABEL[serverOrder.status] ?? serverOrder.status}
                    </Text>
                  </View>
                </View>
                <View style={styles.divider} />
              </>
            )}
            {(realOrderId || order) && (
              <View style={styles.orderInfoRow}>
                <MaterialCommunityIcons
                  name="receipt-text-outline"
                  size={20}
                  color={colors.primary[500]}
                />
                <View style={styles.orderInfoContent}>
                  <Text style={styles.orderInfoLabel}>Pedido</Text>
                  <Text style={styles.orderInfoValue}>
                    {`#${(realOrderId ?? order?.id ?? '').slice(-4)}`}
                    {Number.isFinite(orderTotal) && orderTotal > 0
                      ? ` • ${formatPrice(orderTotal)}`
                      : serverOrder
                        ? ` • ${formatPrice(serverOrder.total)}`
                        : ''}
                  </Text>
                </View>
              </View>
            )}
            {order?.driver && (
              <>
                <View style={styles.divider} />
                <View style={styles.orderInfoRow}>
                  <MaterialCommunityIcons name="account" size={20} color={colors.primary[500]} />
                  <View style={styles.orderInfoContent}>
                    <Text style={styles.orderInfoLabel}>Entregador</Text>
                    <Text style={styles.orderInfoValue}>{order.driver.name}</Text>
                  </View>
                </View>
              </>
            )}
          </Animated.View>
        )}
      </View>

      {/* Buttons */}
      <Animated.View style={[styles.footer, { transform: [{ translateY: buttonTranslate }] }]}>
        <Button title="Acompanhar Pedido" onPress={() => router.replace('/(tabs)/pedidos')} />
        <TouchableOpacity style={styles.secondaryButton} onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.secondaryButtonText}>Voltar ao início</Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}
