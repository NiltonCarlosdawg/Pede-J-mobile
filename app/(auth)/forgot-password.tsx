import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../../src/components/ui/Button';
import { useTheme } from '../../src/hooks/useTheme';
import { apiErrorMessage, authApi } from '../../src/services/api';
import { spacing } from '../../src/theme';

type Step = 'email' | 'code';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        safeArea: { flex: 1, backgroundColor: colors.background },
        content: { flexGrow: 1, padding: spacing.lg, gap: spacing.lg },
        back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
        backText: { color: colors.neutral[700], fontSize: 15 },
        title: { fontSize: 24, fontWeight: '700', color: colors.neutral[900] },
        subtitle: { fontSize: 14, color: colors.neutral[500], lineHeight: 20 },
        card: {
          backgroundColor: colors.surfaceContainerLowest,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          borderRadius: 24,
          padding: spacing.lg,
          gap: spacing.md,
        },
        input: {
          backgroundColor: colors.neutral[50],
          borderWidth: 1,
          borderColor: colors.neutral[200],
          borderRadius: 16,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          fontSize: 16,
          color: colors.neutral[900],
        },
        codeInput: { letterSpacing: 8, textAlign: 'center', fontSize: 22 },
        error: { color: colors.error, fontSize: 13, fontWeight: '600', textAlign: 'center' },
        link: { color: colors.primary[500], fontWeight: '700', textAlign: 'center' },
      }),
    [colors],
  );

  async function sendCode() {
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setError('Insira um email válido.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authApi.forgotPassword(normalized);
      setEmail(normalized);
      setStep('code');
    } catch (e) {
      setError(apiErrorMessage(e, 'Não foi possível enviar o código. Tente novamente.'));
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    if (!/^\d{6}$/.test(codigo)) {
      setError('O código tem 6 dígitos.');
      return;
    }
    if (password.length < 6) {
      setError('A nova senha precisa de pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authApi.resetPassword({ email, codigo, password });
      Alert.alert('Senha alterada', 'Já pode entrar com a nova senha.');
      router.replace('/(auth)/login');
    } catch (e) {
      setError(apiErrorMessage(e, 'Código inválido ou expirado.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity
            style={styles.back}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={14}
          >
            <Ionicons name="chevron-back" size={22} color={colors.neutral[700]} />
            <Text style={styles.backText}>Voltar</Text>
          </TouchableOpacity>

          <View style={{ gap: spacing.xs }}>
            <Text style={styles.title}>Recuperar senha</Text>
            <Text style={styles.subtitle}>
              {step === 'email'
                ? 'Indique o email da sua conta. Enviamos um código de 6 dígitos, válido durante 15 minutos.'
                : `Se ${email} estiver registado, recebeu um código. Introduza-o e escolha a nova senha.`}
            </Text>
          </View>

          <View style={styles.card}>
            {step === 'email' ? (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  placeholderTextColor={colors.neutral[500]}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                  editable={!loading}
                />
                {error && <Text style={styles.error}>{error}</Text>}
                <Button
                  title="Enviar código"
                  onPress={sendCode}
                  loading={loading}
                  disabled={loading}
                />
              </>
            ) : (
              <>
                <TextInput
                  style={[styles.input, styles.codeInput]}
                  placeholder="000000"
                  placeholderTextColor={colors.neutral[300]}
                  value={codigo}
                  onChangeText={(v) => setCodigo(v.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={6}
                  editable={!loading}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Nova senha"
                  placeholderTextColor={colors.neutral[500]}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCorrect={false}
                  editable={!loading}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Confirmar nova senha"
                  placeholderTextColor={colors.neutral[500]}
                  value={confirm}
                  onChangeText={setConfirm}
                  secureTextEntry
                  autoCorrect={false}
                  editable={!loading}
                />
                {error && <Text style={styles.error}>{error}</Text>}
                <Button
                  title="Redefinir senha"
                  onPress={resetPassword}
                  loading={loading}
                  disabled={loading}
                />
                <TouchableOpacity onPress={sendCode} disabled={loading} hitSlop={14}>
                  <Text style={styles.link}>Reenviar código</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
