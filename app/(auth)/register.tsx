import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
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
import { useRegisterMutation } from '../../src/hooks/useApi';
import { useTheme } from '../../src/hooks/useTheme';
import { saveSession, roleFromUser } from '../../src/services/session';
import { LEGAL_URLS } from '../../src/services/config';
import { useAppDispatch } from '../../src/store';
import { setSession } from '../../src/store/authSlice';
import { spacing } from '../../src/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { perfil } = useLocalSearchParams<{ perfil?: string }>();
  // Registo público: cliente ou entregador. Restaurantes registam-se no painel web.
  const isDriver = perfil === 'entregador';
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeAnim] = useState(new Animated.Value(0));
  const dispatch = useAppDispatch();
  const [registerMutation] = useRegisterMutation();

  const styles = React.useMemo(
    () =>
      StyleSheet.create({
        safeArea: {
          flex: 1,
          backgroundColor: colors.background,
        },
        container: {
          flex: 1,
        },
        scrollContent: {
          flexGrow: 1,
          justifyContent: 'flex-start',
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xs,
          paddingBottom: spacing.lg,
          gap: spacing.sm,
        },
        logoSection: {
          alignItems: 'center',
          marginTop: -spacing.sm,
          marginBottom: spacing.sm,
        },
        logo: {
          width: 196,
          height: 196,
          marginBottom: spacing.xs,
        },
        tagline: {
          fontSize: 15,
          fontWeight: '600',
          color: colors.neutral[700],
          textAlign: 'center',
        },
        formCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          borderRadius: 24,
          padding: spacing.lg,
          gap: spacing.md,
        },
        inputWrapper: {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.neutral[50],
          borderWidth: 1,
          borderColor: colors.neutral[200],
          borderRadius: 16,
          paddingHorizontal: spacing.md,
        },
        inputIcon: {
          marginRight: spacing.sm,
        },
        input: {
          flex: 1,
          paddingVertical: spacing.md,
          fontSize: 16,
          color: colors.neutral[900],
        },
        passwordInput: {
          paddingRight: 40,
        },
        eyeButton: {
          position: 'absolute',
          right: spacing.md,
          height: '100%',
          justifyContent: 'center',
        },
        errorText: {
          color: colors.error,
          fontSize: 13,
          fontWeight: '600',
          textAlign: 'center',
        },
        footer: {
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          marginTop: spacing.xs,
        },
        footerText: {
          fontSize: 14,
          color: colors.neutral[500],
        },
        footerLink: {
          fontSize: 14,
          fontWeight: '700',
          color: colors.primary[500],
        },
        termsSection: {
          alignItems: 'center',
        },
        termsText: {
          fontSize: 12,
          lineHeight: 18,
          color: colors.neutral[500],
          textAlign: 'center',
        },
        termsLink: {
          fontWeight: '600',
          color: colors.primary[500],
        },
      }),
    [colors],
  );

  function triggerShake() {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }

  const validateForm = () => {
    if (!name.trim()) {
      setError('Por favor preencha o nome completo.');
      triggerShake();
      return false;
    }

    if (!email.trim()) {
      setError('Por favor preencha o e-mail.');
      triggerShake();
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Por favor insira um e-mail válido.');
      triggerShake();
      return false;
    }

    if (!phone.trim()) {
      setError('Por favor preencha o telefone.');
      triggerShake();
      return false;
    }

    if (!password) {
      setError('Por favor preencha a senha.');
      triggerShake();
      return false;
    }

    if (password.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      triggerShake();
      return false;
    }

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      triggerShake();
      return false;
    }

    return true;
  };

  async function handleRegister() {
    setError(null);

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const registerData = await registerMutation({
        nome: name.trim(),
        email: email.trim().toLowerCase(),
        telefone: phone.trim(),
        password,
        role: isDriver ? 'entregador' : 'cliente',
      }).unwrap();

      const { token, refreshToken, user } = registerData;
      const role = roleFromUser(user);
      await saveSession({ token, refreshToken, user, role });
      dispatch(setSession({ token, user, role }));
      // Entregador nasce pending_approval: vai directo enviar os documentos.
      router.replace(role === 'delivery' ? '/(delivery)/perfil' : '/(tabs)');
      return;
    } catch (err: any) {
      // Erro normalizado pelo RTK Query: { status, data: { message, ... } }
      const data = err?.data;
      const message =
        data?.message ||
        (Array.isArray(data?.message) ? data.message.join(', ') : null) ||
        'Não foi possível criar a conta. Tente novamente.';
      if (data?.code === 'EMAIL_TAKEN' || data?.code === 'PHONE_TAKEN') {
        setError(message);
      } else {
        setError(message);
      }
      triggerShake();
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoSection}>
            <Image
              source={require('../../assets/images/P.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.tagline}>
              {isDriver
                ? 'Registe-se como entregador. Depois envie os documentos para aprovação.'
                : 'Crie a sua conta e comece agora'}
            </Text>
          </View>

          <Animated.View style={[styles.formCard, { transform: [{ translateX: shakeAnim }] }]}>
            <View style={styles.inputWrapper}>
              <Ionicons
                name="person-outline"
                size={20}
                color={colors.neutral[500]}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Nome completo"
                placeholderTextColor={colors.neutral[500]}
                value={name}
                onChangeText={setName}
                editable={!loading}
              />
            </View>

            <View style={styles.inputWrapper}>
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.neutral[500]}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="E-mail"
                placeholderTextColor={colors.neutral[500]}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
            </View>

            <View style={styles.inputWrapper}>
              <Ionicons
                name="call-outline"
                size={20}
                color={colors.neutral[500]}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Telefone"
                placeholderTextColor={colors.neutral[500]}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                editable={!loading}
              />
            </View>

            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.neutral[500]}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Senha"
                placeholderTextColor={colors.neutral[500]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCorrect={false}
                editable={!loading}
              />
              <TouchableOpacity onPress={() => setShowPassword((s) => !s)} style={styles.eyeButton}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.neutral[500]}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.neutral[500]}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Confirmar senha"
                placeholderTextColor={colors.neutral[500]}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                autoCorrect={false}
                editable={!loading}
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword((s) => !s)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.neutral[500]}
                />
              </TouchableOpacity>
            </View>

            {error && <Text style={styles.errorText}>{error}</Text>}

            <Button
              title={loading ? 'Criando conta...' : 'Criar conta'}
              onPress={handleRegister}
              loading={loading}
              disabled={loading}
            />

            <View style={styles.footer}>
              <Text style={styles.footerText}>Já tem conta? </Text>
              <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
                <Text style={styles.footerLink}>Entre aqui</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>

          <View style={styles.termsSection}>
            <Text style={styles.termsText}>
              Ao criar uma conta, concorda com os{' '}
              <Text style={styles.termsLink} onPress={() => void Linking.openURL(LEGAL_URLS.terms)}>
                Termos de Uso
              </Text>{' '}
              e a{' '}
              <Text
                style={styles.termsLink}
                onPress={() => void Linking.openURL(LEGAL_URLS.privacy)}
              >
                Política de Privacidade
              </Text>
              .
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
