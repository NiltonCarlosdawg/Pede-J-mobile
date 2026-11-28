import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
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

import { Button } from '../src/components/ui/Button';
import { ConfirmDialog } from '../src/components/ui/ConfirmDialog';
import { Header } from '../src/components/ui/Header';
import { useTheme } from '../src/hooks/useTheme';
import { apiErrorMessage, authApi } from '../src/services/api';
import { LEGAL_URLS } from '../src/services/config';
import { clearStoredSession, loadSession, saveSession } from '../src/services/session';
import { useAppDispatch } from '../src/store';
import { clearSession, setSession } from '../src/store/authSlice';
import { clearCart } from '../src/store/cartSlice';
import { spacing } from '../src/theme';

/**
 * Conta e segurança — partilhado por cliente e entregador: alterar senha,
 * documentos legais e eliminação da conta (exigida pela App Store/Google Play).
 */
export default function AccountScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useTheme();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [changing, setChanging] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl * 2 },
        card: {
          backgroundColor: colors.surfaceContainerLowest,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
          borderRadius: 20,
          padding: spacing.lg,
          gap: spacing.md,
        },
        dangerCard: { borderColor: colors.error },
        title: { fontSize: 17, fontWeight: '700', color: colors.neutral[900] },
        text: { fontSize: 14, color: colors.neutral[600], lineHeight: 20 },
        input: {
          backgroundColor: colors.neutral[50],
          borderWidth: 1,
          borderColor: colors.neutral[200],
          borderRadius: 14,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          fontSize: 16,
          color: colors.neutral[900],
        },
        error: { color: colors.error, fontSize: 13, fontWeight: '600' },
        linkRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: spacing.sm,
        },
        linkText: { fontSize: 15, color: colors.neutral[900] },
        deleteButton: {
          backgroundColor: colors.error,
          borderRadius: 14,
          paddingVertical: spacing.md,
          alignItems: 'center',
          opacity: deleting ? 0.6 : 1,
        },
        deleteButtonText: { color: colors.white, fontWeight: '700', fontSize: 16 },
      }),
    [colors, deleting],
  );

  async function handleChangePassword() {
    if (!current) {
      setChangeError('Indique a senha actual.');
      return;
    }
    if (next.length < 6) {
      setChangeError('A nova senha precisa de pelo menos 6 caracteres.');
      return;
    }
    if (next !== confirm) {
      setChangeError('As senhas não coincidem.');
      return;
    }
    setChangeError(null);
    setChanging(true);
    try {
      const { data } = await authApi.changePassword({ passwordAtual: current, novaPassword: next });
      // As outras sessões terminaram; esta continua com o par de tokens novo.
      const session = await loadSession();
      if (session) {
        const updated = { ...session, token: data.token, refreshToken: data.refreshToken };
        await saveSession(updated);
        dispatch(setSession({ token: updated.token, user: updated.user, role: updated.role }));
      }
      setCurrent('');
      setNext('');
      setConfirm('');
      Alert.alert('Senha alterada', 'As sessões noutros dispositivos foram terminadas.');
    } catch (e) {
      setChangeError(apiErrorMessage(e, 'Não foi possível alterar a senha.'));
    } finally {
      setChanging(false);
    }
  }

  async function handleDeleteAccount() {
    setShowDeleteConfirm(false);
    setDeleting(true);
    setDeleteError(null);
    try {
      await authApi.deleteAccount(deletePassword);
      await clearStoredSession();
      dispatch(clearCart());
      dispatch(clearSession());
      router.replace('/(auth)/login');
      Alert.alert('Conta eliminada', 'Os seus dados pessoais foram removidos.');
    } catch (e) {
      setDeleteError(apiErrorMessage(e, 'Não foi possível eliminar a conta.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header title="Conta e segurança" showBack />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.title}>Alterar senha</Text>
            <TextInput
              style={styles.input}
              placeholder="Senha actual"
              placeholderTextColor={colors.neutral[500]}
              value={current}
              onChangeText={setCurrent}
              secureTextEntry
              editable={!changing}
            />
            <TextInput
              style={styles.input}
              placeholder="Nova senha"
              placeholderTextColor={colors.neutral[500]}
              value={next}
              onChangeText={setNext}
              secureTextEntry
              editable={!changing}
            />
            <TextInput
              style={styles.input}
              placeholder="Confirmar nova senha"
              placeholderTextColor={colors.neutral[500]}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              editable={!changing}
            />
            {changeError && <Text style={styles.error}>{changeError}</Text>}
            <Button
              title="Guardar nova senha"
              onPress={handleChangePassword}
              loading={changing}
              disabled={changing}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Documentos</Text>
            {[
              { label: 'Política de Privacidade', url: LEGAL_URLS.privacy },
              { label: 'Termos de Uso', url: LEGAL_URLS.terms },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={styles.linkRow}
                onPress={() => void Linking.openURL(item.url)}
                accessibilityRole="link"
                hitSlop={14}
              >
                <Text style={styles.linkText}>{item.label}</Text>
                <MaterialCommunityIcons name="open-in-new" size={18} color={colors.neutral[500]} />
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.card, styles.dangerCard]}>
            <Text style={styles.title}>Eliminar conta</Text>
            <Text style={styles.text}>
              Remove o seu nome, email, telefone, moradas e métodos de pagamento, e termina todas as
              sessões. O histórico de pedidos é mantido sem dados de contacto, por obrigação legal e
              fiscal. Esta acção não pode ser desfeita. Não é possível eliminar a conta com pedidos
              em curso.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Confirme com a sua senha"
              placeholderTextColor={colors.neutral[500]}
              value={deletePassword}
              onChangeText={setDeletePassword}
              secureTextEntry
              editable={!deleting}
            />
            {deleteError && <Text style={styles.error}>{deleteError}</Text>}
            <TouchableOpacity
              style={styles.deleteButton}
              disabled={deleting || !deletePassword}
              onPress={() => setShowDeleteConfirm(true)}
              accessibilityRole="button"
              accessibilityLabel="Eliminar conta"
            >
              <Text style={styles.deleteButtonText}>
                {deleting ? 'A eliminar…' : 'Eliminar conta'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={showDeleteConfirm}
        title="Eliminar conta?"
        message="Os seus dados pessoais serão removidos de forma permanente."
        confirmText="Eliminar"
        cancelText="Cancelar"
        icon="account-remove"
        iconColor={colors.error}
        onConfirm={handleDeleteAccount}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </SafeAreaView>
  );
}
