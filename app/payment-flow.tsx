import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../src/components/ui/Button';
import { Header } from '../src/components/ui/Header';
import { useAppDispatch, useAppSelector } from '../src/store';
import { selectOrders, type Order } from '../src/store/ordersSlice';
import {
  createPaymentTransaction,
  updateTransactionStatus,
  selectPaymentMethods,
  isPaymentMethodAvailable,
} from '../src/store/paymentMethodsSlice';
import { spacing, typography, formatPrice } from '../src/theme';
import { useTheme } from '../src/hooks/useTheme';
import {
  useGetPaymentQuery,
  useInitiatePaymentMutation,
  useGetOrderPaymentsQuery,
  useGetOrderByIdQuery,
} from '../src/hooks/useApi';
import { PaymentMethod, PaymentResponse } from '../src/types';
import { playPaymentSuccess } from '../src/utils/sounds';

export default function PaymentFlowScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    orderId?: string;
    methodId?: string;
    paymentId?: string;
  }>();
  const orderId = params.orderId ?? '';
  const paramPaymentId = params.paymentId ?? '';
  const { colors } = useTheme();
  const dispatch = useAppDispatch();
  const orders = useAppSelector(selectOrders);
  // Deep link frio: a slice local pode ainda não ter o pedido — vai à API.
  const { data: serverDetail, isFetching: orderFetching } = useGetOrderByIdQuery(orderId, {
    skip: !orderId,
  });
  const serverOrder = (serverDetail as unknown as { order?: Order } | undefined)?.order;
  const order = orders.find((o) => o.id === orderId) ?? serverOrder;
  const orderMissing = Boolean(orderId) && !orderFetching && !order;

  const storedPaymentMethods = useAppSelector(selectPaymentMethods);
  const paymentMethod =
    (order?.payment as PaymentMethod | undefined) ??
    storedPaymentMethods.find((m) => m.isDefault && isPaymentMethodAvailable(m)) ??
    storedPaymentMethods.find((m) => isPaymentMethodAvailable(m));
  const [initiatePayment] = useInitiatePaymentMutation();

  const [step, setStep] = useState<
    'confirm' | 'phone' | 'processing' | 'awaiting' | 'success' | 'expired'
  >('confirm');
  const [pin, setPin] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(180);
  const [payment, setPayment] = useState<PaymentResponse | null>(null);
  const [pulseAnim] = useState(() => new Animated.Value(1));

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        content: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
        orderInfo: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 20,
          padding: spacing.lg,
          marginBottom: spacing.lg,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        orderLabel: { ...typography.bodySm, color: colors.neutral[500], marginBottom: spacing.xs },
        orderValue: { ...typography.labelLg, color: colors.onSurface, fontWeight: '800' },
        totalValue: {
          ...typography.h2,
          color: colors.primary[500],
          fontWeight: '800',
          marginTop: spacing.sm,
        },
        methodInfo: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          backgroundColor: colors.surfaceContainer,
          borderRadius: 16,
          padding: spacing.md,
          marginBottom: spacing.lg,
        },
        methodIcon: {
          width: 48,
          height: 48,
          borderRadius: 14,
          backgroundColor: colors.primary[100],
          alignItems: 'center',
          justifyContent: 'center',
        },
        methodName: { ...typography.labelLg, color: colors.onSurface, fontWeight: '700' },
        methodInfoText: { flex: 1 },
        methodDesc: { ...typography.bodySm, color: colors.neutral[500], marginTop: 2 },
        sectionTitle: { ...typography.h3, color: colors.onSurface, marginBottom: spacing.md },
        description: {
          ...typography.bodySm,
          color: colors.neutral[600],
          marginBottom: spacing.lg,
          lineHeight: 22,
        },
        input: {
          backgroundColor: colors.surfaceContainer,
          borderRadius: 16,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          fontSize: 18,
          color: colors.onSurface,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          marginBottom: spacing.md,
        },
        pinInput: {
          backgroundColor: colors.surfaceContainer,
          borderRadius: 16,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          fontSize: 24,
          color: colors.onSurface,
          textAlign: 'center',
          letterSpacing: 8,
          fontWeight: '700',
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          marginBottom: spacing.md,
        },
        errorText: {
          color: colors.error,
          ...typography.bodySm,
          textAlign: 'center',
          marginBottom: spacing.sm,
        },
        processingContainer: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.xl,
        },
        processingText: {
          ...typography.h3,
          color: colors.onSurface,
          marginTop: spacing.lg,
          marginBottom: spacing.sm,
        },
        processingSubtext: {
          ...typography.bodySm,
          color: colors.neutral[500],
          textAlign: 'center',
        },
        awaitingContainer: {
          flex: 1,
          alignItems: 'center',
          padding: spacing.xl,
          paddingTop: spacing.xxl,
        },
        pulseCircle: {
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: colors.primary[100],
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.lg,
        },
        timerText: {
          ...typography.h3,
          color: colors.primary[500],
          marginTop: spacing.md,
          fontWeight: '800',
        },
        awaitingTitle: {
          ...typography.h3,
          color: colors.onSurface,
          marginTop: spacing.lg,
          marginBottom: spacing.sm,
          textAlign: 'center',
        },
        awaitingSubtext: {
          ...typography.bodySm,
          color: colors.neutral[500],
          textAlign: 'center',
          lineHeight: 20,
        },
        stepsList: {
          marginTop: spacing.lg,
          gap: spacing.md,
          width: '100%',
        },
        stepItem: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          padding: spacing.md,
          borderRadius: 12,
          backgroundColor: colors.surfaceContainerLowest,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        stepItemActive: {
          borderColor: colors.primary[500],
          backgroundColor: colors.primary[50],
        },
        stepNumber: {
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: colors.primary[500],
          alignItems: 'center',
          justifyContent: 'center',
        },
        stepNumberText: { color: colors.white, fontSize: 13, fontWeight: '800' },
        stepText: { ...typography.bodySm, color: colors.onSurface, fontWeight: '600', flex: 1 },
        successContainer: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.xl,
        },
        successIcon: {
          width: 80,
          height: 80,
          borderRadius: 40,
          backgroundColor: colors.primary[100],
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.lg,
        },
        successTitle: {
          ...typography.h2,
          color: colors.onSurface,
          marginBottom: spacing.sm,
          fontWeight: '800',
        },
        successText: {
          ...typography.bodySm,
          color: colors.neutral[500],
          textAlign: 'center',
          marginBottom: spacing.xl,
        },
      }),
    [colors],
  );

  useEffect(() => {
    if (step === 'awaiting' && timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [step, timer]);

  // Push 1 é gerado pelo restaurante na confirmação e o push 2 no fecho
  // da entrega: se já existir tx (parâmetro ou lista), adopta-se em vez de
  // iniciar nova (evita duplo débito).
  const { data: paramPaymentData } = useGetPaymentQuery(
    { orderId, paymentId: paramPaymentId },
    { skip: !orderId || !paramPaymentId },
  );
  const { data: orderPaymentsData } = useGetOrderPaymentsQuery(orderId, {
    skip: !orderId || !!paramPaymentId,
  });
  const adoptedRef = useRef(false);

  useEffect(() => {
    if (adoptedRef.current || !orderId || step !== 'confirm' || payment) return;
    const fromParam = paramPaymentData?.payment;
    if (paramPaymentId && !fromParam) return;
    const candidate =
      fromParam ??
      orderPaymentsData?.payments.find(
        (p) => p.purpose !== 'delivery' && (p.status === 'pending' || p.status === 'processing'),
      ) ??
      orderPaymentsData?.payments.find(
        (p) => p.purpose === 'delivery' && (p.status === 'pending' || p.status === 'processing'),
      ) ??
      orderPaymentsData?.payments.find((p) => p.status === 'completed');
    if (!candidate && (paramPaymentId || orderPaymentsData)) {
      // Lista carregada sem tx aproveitável: fica no ecrã inicial (re-push).
      if (paramPaymentId) {
        adoptedRef.current = true;
        setStep('expired');
      }
      return;
    }
    if (!candidate) return;
    adoptedRef.current = true;
    setPayment(candidate);
    if (candidate.status === 'completed') {
      setStep('success');
    } else if (candidate.status === 'pending' || candidate.status === 'processing') {
      setTimer(candidate.push?.expiresInSeconds ?? 90);
      setStep('awaiting');
    } else {
      setStep('expired');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramPaymentData, orderPaymentsData, orderId, paramPaymentId]);

  // Polling do pagamento via RTK Query: só enquanto o step é "awaiting"
  // (antes era um setInterval manual de 5s com a mesma condição).
  const { data: paymentData, isError: paymentPollError } = useGetPaymentQuery(
    { orderId, paymentId: payment?.id ?? '' },
    {
      pollingInterval: 5000,
      skip: !orderId || !payment?.id || step !== 'awaiting',
    },
  );

  useEffect(() => {
    const nextPayment = paymentData?.payment;
    if (!nextPayment) return;
    // Sincroniza o estado local com o pagamento devolvido pela API de polling (fonte externa);
    // só existe dentro deste efeito de subscrição, por isso não pode ser movida para o render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPayment(nextPayment);
    if (nextPayment.status === 'completed') {
      dispatch(
        updateTransactionStatus({
          transactionId: nextPayment.id,
          status: 'completed',
          completedAt: nextPayment.completedAt ?? new Date().toISOString(),
        }),
      );
      setStep('success');
    } else if (nextPayment.status === 'failed' || nextPayment.status === 'cancelled') {
      if (nextPayment.purpose === 'delivery') {
        setStep('expired');
      } else {
        setError('Pagamento não confirmado. Tente novamente.');
        setStep('confirm');
      }
    }
  }, [paymentData, dispatch]);

  useEffect(() => {
    if (paymentPollError) {
      console.error('Failed to refresh payment:', paymentPollError);
    }
  }, [paymentPollError]);

  useEffect(() => {
    if (step === 'success') {
      playPaymentSuccess();
    }
  }, [step]);

  useEffect(() => {
    if (step === 'awaiting') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 1000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ]),
      ).start();
    }
  }, [step, pulseAnim]);

  const paymentIdempotencyKeyRef = useRef<string | null>(null);
  // Montante real em cobrança (push 1 = só produtos; push 2 = só entrega).
  const shownAmount = payment?.amount ?? order?.total ?? 0;
  const isDeliveryPayment = payment?.purpose === 'delivery';
  const amountLabel = isDeliveryPayment ? 'Taxa de entrega' : 'Total a pagar';
  // Chave de idempotência gerada fora do render (uma única vez por sessão de pagamento):
  // retentativas reutilizam a mesma chave para o servidor não iniciar dois pagamentos.
  useEffect(() => {
    if (paymentIdempotencyKeyRef.current || !orderId || !paymentMethod) return;
    paymentIdempotencyKeyRef.current = `${orderId}-${paymentMethod.type}-${Date.now()}`;
  }, [orderId, paymentMethod]);

  async function initiateBackendPayment(phoneNumber?: string) {
    if (!paymentMethod || !orderId) {
      setError('Pedido sem confirmação do servidor. Volte ao checkout.');
      setStep('confirm');
      return;
    }

    const { payment: nextPayment } = await initiatePayment({
      orderId,
      body: { methodType: paymentMethod.type, phoneNumber },
      idempotencyKey: paymentIdempotencyKeyRef.current ?? undefined,
    }).unwrap();
    setPayment(nextPayment);
    dispatch(
      createPaymentTransaction({
        id: nextPayment.id,
        orderId,
        methodType: paymentMethod.type,
        amount: nextPayment.amount,
        status: nextPayment.status,
        push: nextPayment.push,
        reference: nextPayment.reference,
        completedAt: nextPayment.completedAt,
      }),
    );

    if (nextPayment.status === 'completed') {
      setStep('success');
      return;
    }

    setTimer(nextPayment.push?.expiresInSeconds ?? 90);
    setStep('awaiting');
  }

  function handleConfirm() {
    if (!paymentMethod || !order) {
      setError('Pedido não encontrado. Volte ao carrinho.');
      return;
    }

    if (paymentMethod.type === 'multicaixa_express' || paymentMethod.type === 'facipay') {
      setStep('phone');
      return;
    }

    setStep('processing');
    initiateBackendPayment().catch((err) => {
      console.error('Failed to initiate payment:', err);
      setError(
        'Não foi possível iniciar o pagamento no servidor. Verifique a ligação e tente novamente.',
      );
      setStep('confirm');
    });
  }

  const ENTITY_CODE = '90001';
  const ENTITY_NAME = 'PedeJá Lda';

  function handlePhoneSubmit() {
    const normalized = phone.replace(/\D/g, '');
    if (normalized.length < 9) {
      setError('Número de telefone inválido. Use 9 dígitos.');
      return;
    }
    setError('');
    setStep('processing');
    initiateBackendPayment(`+244${normalized.slice(-9)}`).catch((err) => {
      console.error('Failed to initiate phone payment:', err);
      setError('Não foi possível iniciar o pagamento. Tente novamente.');
      setStep('phone');
    });
  }

  function handlePinConfirm() {
    if (pin.length < 4) {
      setError('PIN deve ter pelo menos 4 dígitos');
      return;
    }
    setError('');
    setStep('processing');
    initiateBackendPayment().catch((err) => {
      console.error('Failed to initiate wallet payment:', err);
      setError('Não foi possível iniciar o pagamento. Verifique o PIN e tente novamente.');
      setStep('confirm');
    });
  }

  function formatTimer(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function renderConfirmStep() {
    return (
      <>
        <View style={styles.orderInfo}>
          <Text style={styles.orderLabel}>{amountLabel}</Text>
          <Text style={styles.totalValue}>{formatPrice(shownAmount)}</Text>
        </View>

        <View style={styles.methodInfo}>
          <View style={styles.methodIcon}>
            <MaterialCommunityIcons
              name={paymentMethod?.type === 'multicaixa_express' ? 'bank-transfer' : 'wallet'}
              size={24}
              color={colors.primary[500]}
            />
          </View>
          <View style={styles.methodInfoText}>
            <Text style={styles.methodName}>{paymentMethod?.label}</Text>
            <Text style={styles.methodDesc}>{getMethodDescription()}</Text>
          </View>
        </View>

        {(paymentMethod?.type === 'paypay' || paymentMethod?.type === 'unitel_money') && (
          <>
            <Text
              style={{
                ...typography.labelLg,
                color: colors.neutral[700],
                marginBottom: spacing.sm,
              }}
            >
              Insira o PIN de confirmação
            </Text>
            <TextInput
              style={styles.pinInput}
              value={pin}
              onChangeText={(text) => {
                setPin(text.replace(/[^0-9]/g, '').slice(0, 6));
                setError('');
              }}
              keyboardType="numeric"
              maxLength={6}
              secureTextEntry
              placeholder="••••"
            />
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </>
        )}

        <Button
          title={
            paymentMethod?.type === 'multicaixa_express' || paymentMethod?.type === 'facipay'
              ? 'Continuar'
              : 'Confirmar Pagamento'
          }
          onPress={
            paymentMethod?.type === 'multicaixa_express' || paymentMethod?.type === 'facipay'
              ? handleConfirm
              : handlePinConfirm
          }
          disabled={
            (paymentMethod?.type !== 'multicaixa_express' &&
              paymentMethod?.type !== 'facipay' &&
              pin.length < 4) ||
            !paymentMethod
          }
        />
      </>
    );
  }

  function renderPhoneStep() {
    const isFacipay = paymentMethod?.type === 'facipay';

    return (
      <>
        <View style={styles.orderInfo}>
          <Text style={styles.orderLabel}>{amountLabel}</Text>
          <Text style={styles.totalValue}>{formatPrice(shownAmount)}</Text>
        </View>

        <View style={styles.methodInfo}>
          <View style={styles.methodIcon}>
            <MaterialCommunityIcons
              name={isFacipay ? 'cellphone' : 'bank-transfer'}
              size={24}
              color={colors.primary[500]}
            />
          </View>
          <View>
            <Text style={styles.methodName}>{isFacipay ? 'FaciPay' : 'Multicaixa Express'}</Text>
            <Text style={styles.methodDesc}>
              {isFacipay ? 'Pagamento direto via app FaciPay' : 'Pagamento via notificação push'}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Número de telefone</Text>
        <Text style={styles.description}>
          {isFacipay
            ? 'Insira o número de telefone associado à sua conta FaciPay. Vamos abrir o app FaciPay para você confirmar o pagamento.'
            : 'Insira o número de telefone associado à sua conta Multicaixa Express. Receberá uma notificação na aplicação do seu banco para confirmar o pagamento.'}
        </Text>

        <Text
          style={{ ...typography.labelLg, color: colors.neutral[700], marginBottom: spacing.sm }}
        >
          Telemóvel (Ex: 923456789)
        </Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={(text) => {
            const numeric = text.replace(/[^0-9]/g, '').slice(0, 9);
            setPhone(numeric);
            setError('');
          }}
          keyboardType="numeric"
          maxLength={9}
          placeholder="923456789"
        />
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Button
          title={isFacipay ? 'Abrir FaciPay e Confirmar' : 'Enviar pedido de pagamento'}
          onPress={handlePhoneSubmit}
          disabled={phone.length < 9}
        />

        <Text
          style={{
            ...typography.bodySm,
            color: colors.neutral[500],
            marginTop: spacing.lg,
            textAlign: 'center',
          }}
        >
          {isFacipay
            ? 'Será aberto o app FaciPay para confirmação do pagamento'
            : 'Será enviado um pedido de pagamento via EMIS (Multicaixa Express)'}
        </Text>
      </>
    );
  }

  function renderProcessingStep() {
    const isMulticaixa = paymentMethod?.type === 'multicaixa_express';
    const isFacipay = paymentMethod?.type === 'facipay';

    return (
      <View style={styles.processingContainer}>
        <ActivityIndicator size="large" color={colors.primary[500]} />
        <Text style={styles.processingText}>A processar...</Text>
        <Text style={styles.processingSubtext}>
          {isMulticaixa
            ? 'A enviar pedido de pagamento via EMIS...'
            : isFacipay
              ? 'A preparar pagamento no app FaciPay...'
              : 'Por favor aguarde enquanto confirmamos a transação com ' + paymentMethod?.label}
        </Text>

        {(isMulticaixa || isFacipay) && (
          <View style={{ marginTop: spacing.lg, width: '100%', paddingHorizontal: spacing.md }}>
            <View
              style={{
                backgroundColor: colors.surfaceContainerLowest,
                borderRadius: 16,
                padding: spacing.md,
                borderWidth: 1,
                borderColor: colors.surfaceVariant,
              }}
            >
              <Text
                style={{
                  ...typography.labelCaps,
                  color: colors.neutral[500],
                  marginBottom: spacing.sm,
                }}
              >
                {isFacipay ? 'REQUISIÇÃO FACIPAY' : 'REQUISIÇÃO EMIS'}
              </Text>
              <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>Entidade</Text>
                  <Text
                    style={{ ...typography.bodySm, fontWeight: '700', color: colors.onSurface }}
                  >
                    {ENTITY_CODE} - {ENTITY_NAME}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>Valor</Text>
                  <Text
                    style={{ ...typography.bodySm, fontWeight: '700', color: colors.onSurface }}
                  >
                    {formatPrice(shownAmount)}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>
                    Telemóvel
                  </Text>
                  <Text
                    style={{ ...typography.bodySm, fontWeight: '700', color: colors.onSurface }}
                  >
                    +244 {phone}
                  </Text>
                </View>
                <View
                  style={{
                    height: 1,
                    backgroundColor: colors.surfaceVariant,
                    marginVertical: spacing.xs,
                  }}
                />
                <Text
                  style={{
                    ...typography.bodySm,
                    color: colors.primary[500],
                    textAlign: 'center',
                    fontWeight: '600',
                  }}
                >
                  {isFacipay
                    ? 'Aguardando confirmação no app FaciPay...'
                    : 'Aguardando resposta do Multicaixa Express...'}
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    );
  }

  function renderExpiredStep() {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successIcon}>
          <MaterialCommunityIcons
            name="clock-alert-outline"
            size={40}
            color={colors.primary[500]}
          />
        </View>
        <Text style={styles.successTitle}>Pedido expirado</Text>
        <Text style={styles.successText}>
          {isDeliveryPayment
            ? 'O push da taxa de entrega expirou. Gere um novo push no acompanhamento do pedido.'
            : 'Este pedido de pagamento expirou. Volte ao acompanhamento para gerar um novo.'}
        </Text>
        <Button title="Voltar" onPress={() => router.back()} />
      </View>
    );
  }

  function renderAwaitingStep() {
    const isFacipay = paymentMethod?.type === 'facipay';

    return (
      <View style={styles.awaitingContainer}>
        <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim }] }]}>
          <MaterialCommunityIcons name="cellphone-message" size={40} color={colors.primary[500]} />
        </Animated.View>

        <Text style={styles.awaitingTitle}>Aguardando confirmação</Text>
        <Text style={styles.awaitingSubtext}>
          {isFacipay
            ? 'Abra o app FaciPay e confirme o pagamento.\nAssim que confirmar, voltaremos automaticamente.'
            : 'Um pedido de pagamento foi enviado para o seu telemóvel.\nConfirme a transação na aplicação do seu banco.'}
        </Text>

        <Text style={styles.timerText}>{formatTimer(timer)}</Text>
        <Text style={{ ...typography.bodySm, color: colors.neutral[500], marginTop: spacing.xs }}>
          Expira em {formatTimer(timer)}
        </Text>
        {payment?.reference ? (
          <View style={{ marginTop: spacing.md, width: '100%', paddingHorizontal: spacing.sm }}>
            <View
              style={{
                backgroundColor: colors.surfaceContainerLowest,
                borderRadius: 16,
                padding: spacing.md,
                borderWidth: 1,
                borderColor: colors.surfaceVariant,
              }}
            >
              <Text
                style={{
                  ...typography.labelCaps,
                  color: colors.neutral[500],
                  marginBottom: spacing.sm,
                }}
              >
                REFERÊNCIA MULTICAIXA
              </Text>
              <Text style={{ ...typography.h3, color: colors.onSurface, fontWeight: '800' }}>
                Entidade {payment.reference.entity}
              </Text>
              <Text
                style={{
                  ...typography.h2,
                  color: colors.primary[500],
                  fontWeight: '800',
                  marginTop: spacing.xs,
                }}
              >
                {payment.reference.reference}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={{ marginTop: spacing.lg, width: '100%', paddingHorizontal: spacing.sm }}>
          <View
            style={{
              backgroundColor: colors.surfaceContainerLowest,
              borderRadius: 16,
              padding: spacing.md,
              borderWidth: 1,
              borderColor: colors.surfaceVariant,
              marginBottom: spacing.lg,
            }}
          >
            <Text
              style={{
                ...typography.labelCaps,
                color: colors.neutral[500],
                marginBottom: spacing.sm,
              }}
            >
              {isFacipay ? 'DETALHES DO PEDIDO FACIPAY' : 'DETALHES DO PEDIDO EMIS'}
            </Text>
            <View style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>Entidade</Text>
                <Text style={{ ...typography.bodySm, fontWeight: '700', color: colors.onSurface }}>
                  {ENTITY_CODE} - {ENTITY_NAME}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>Valor</Text>
                <Text
                  style={{ ...typography.bodySm, fontWeight: '700', color: colors.primary[500] }}
                >
                  {formatPrice(shownAmount)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ ...typography.bodySm, color: colors.neutral[600] }}>Telemóvel</Text>
                <Text style={{ ...typography.bodySm, fontWeight: '700', color: colors.onSurface }}>
                  +244 {phone}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.stepsList}>
          <View style={[styles.stepItem, styles.stepItemActive]}>
            <View style={styles.stepNumber}>
              <MaterialCommunityIcons name="check" size={16} color={colors.white} />
            </View>
            <Text style={styles.stepText}>
              {isFacipay ? 'Pedido enviado para app FaciPay' : 'Pedido enviado via EMIS'}
            </Text>
          </View>

          <View style={[styles.stepItem, timer < 170 ? styles.stepItemActive : {}]}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={styles.stepText}>
              {isFacipay
                ? 'Notificação recebida no FaciPay'
                : 'Notificação recebida no app do banco'}
            </Text>
          </View>

          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={styles.stepText}>Confirme o pagamento no app</Text>
          </View>
        </View>

        <Text
          style={{
            ...typography.bodySm,
            color: colors.neutral[500],
            marginTop: spacing.lg,
            textAlign: 'center',
            fontStyle: 'italic',
          }}
        >
          {isFacipay
            ? 'A aprovação será recebida automaticamente do FaciPay'
            : 'A aprovação será recebida automaticamente do Multicaixa Express'}
        </Text>
      </View>
    );
  }

  function renderSuccessStep() {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successIcon}>
          <MaterialCommunityIcons name="check" size={40} color={colors.primary[500]} />
        </View>
        <Text style={styles.successTitle}>Pagamento Confirmado!</Text>
        <Text style={styles.successText}>
          {isDeliveryPayment
            ? `A taxa de entrega de ${formatPrice(shownAmount)} foi paga com sucesso. Obrigado!`
            : `O pagamento de ${formatPrice(shownAmount)} via ${paymentMethod?.label} foi processado com sucesso.`}
        </Text>
        {isDeliveryPayment ? (
          <Button title="Ver Pedidos" onPress={() => router.replace('/(tabs)/pedidos')} />
        ) : (
          <Button
            title="Ver Pedido"
            onPress={() =>
              router.replace({
                pathname: '/order-success',
                params: { orderId, total: String(shownAmount) },
              })
            }
          />
        )}
      </View>
    );
  }

  function getMethodDescription() {
    switch (paymentMethod?.type) {
      case 'paypay':
        return 'O pagamento será debitado da sua carteira PayPay. Insira o PIN de confirmação.';
      case 'multicaixa_express':
        return 'Receberá uma notificação na aplicação do seu banco para confirmar o pagamento.';
      case 'unitel_money':
        return 'O pagamento será debitado da sua carteira Unitel Money. Insira o PIN de confirmação.';
      case 'facipay':
        return 'Abra o app FaciPay no seu telemóvel e confirme o pagamento.';
      default:
        return 'Confirme o pagamento do seu pedido.';
    }
  }

  if (orderMissing) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <Header title="Pagamento" showBack onBackPress={() => router.back()} />
        <View style={styles.content}>
          <View style={styles.orderInfo}>
            <Text style={styles.orderLabel}>Pedido</Text>
            <Text style={styles.orderValue}>Pedido não encontrado</Text>
            <Text style={styles.description}>Volte ao histórico de pedidos e tente novamente.</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Pagamento" showBack onBackPress={() => router.back()} />
      <View style={styles.content}>
        {step === 'confirm' &&
          (orderFetching && !order ? (
            <Text style={styles.description}>A carregar o pedido…</Text>
          ) : (
            renderConfirmStep()
          ))}
        {step === 'phone' && renderPhoneStep()}
        {step === 'processing' && renderProcessingStep()}
        {step === 'awaiting' && renderAwaitingStep()}
        {step === 'success' && renderSuccessStep()}
        {step === 'expired' && renderExpiredStep()}
      </View>
    </SafeAreaView>
  );
}
