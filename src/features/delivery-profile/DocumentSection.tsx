import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import {
  apiErrorMessage,
  deliveryApi,
  type DriverDocument,
  type DriverDocumentsResponse,
} from '../../services/api';
import { spacing } from '../../theme';
import { documentIcons } from './constants';

const STATUS_LABEL: Record<DriverDocument['status'], string> = {
  approved: 'Aprovado',
  pending: 'Em análise',
  rejected: 'Recusado',
};

/**
 * Documentos do entregador, guardados no servidor (privados) e revistos pelo
 * admin. Sem BI, carta de condução e livrete aprovados a conta não é activada.
 */
export function DocumentSection() {
  const { colors } = useTheme();
  const [state, setState] = useState<DriverDocumentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyType, setBusyType] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await deliveryApi.getDocuments();
      setState(data);
      setLoadError(null);
    } catch (e) {
      setLoadError(apiErrorMessage(e, 'Não foi possível carregar os documentos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = useCallback(
    async (type: string) => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
          copyToCacheDirectory: true,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const file = result.assets[0];
        if (file.size && file.size > 10 * 1024 * 1024) {
          Alert.alert('Ficheiro demasiado grande', 'O limite é 10 MB.');
          return;
        }
        setBusyType(type);
        await deliveryApi.uploadDocument(type, {
          uri: file.uri,
          name: file.name || `${type}.pdf`,
          mimeType: file.mimeType,
        });
        await load();
      } catch (e) {
        Alert.alert('Erro', apiErrorMessage(e, 'Não foi possível enviar o documento.'));
      } finally {
        setBusyType(null);
      }
    },
    [load],
  );

  const handleRemove = useCallback(
    (doc: DriverDocument) => {
      Alert.alert('Remover documento', `Remover ${doc.label}?`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusyType(doc.type);
              await deliveryApi.removeDocument(doc.id);
              await load();
            } catch (e) {
              Alert.alert('Erro', apiErrorMessage(e, 'Não foi possível remover o documento.'));
            } finally {
              setBusyType(null);
            }
          },
        },
      ]);
    },
    [load],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 24,
          padding: spacing.lg,
          marginBottom: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceVariant,
        },
        cardHeader: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: spacing.md,
        },
        sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
        banner: { borderRadius: 14, padding: spacing.md, marginBottom: spacing.md, gap: 4 },
        bannerTitle: { fontSize: 14, fontWeight: '700' },
        bannerText: { fontSize: 13, lineHeight: 18 },
        item: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.sm,
          borderBottomWidth: 1,
          borderBottomColor: colors.surfaceVariant,
        },
        icon: {
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: colors.primary[100],
          alignItems: 'center',
          justifyContent: 'center',
        },
        content: { flex: 1 },
        label: { fontSize: 14, fontWeight: '600', color: colors.onSurface, marginBottom: 2 },
        meta: { fontSize: 12, color: colors.neutral[500] },
        reason: { fontSize: 12, color: colors.error, marginTop: 2 },
        pill: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 8 },
        pillText: { fontSize: 11, fontWeight: '700' },
        actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
        uploadButton: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: spacing.sm,
          paddingVertical: 6,
          borderRadius: 8,
          backgroundColor: colors.primary[100],
        },
        uploadButtonText: { fontSize: 12, fontWeight: '700', color: colors.primary[500] },
        retry: { color: colors.primary[500], fontWeight: '700', marginTop: spacing.sm },
      }),
    [colors],
  );

  const pillColors = (status: DriverDocument['status']) =>
    status === 'approved'
      ? { bg: colors.success + '22', fg: colors.success }
      : status === 'rejected'
        ? { bg: colors.error + '18', fg: colors.error }
        : { bg: colors.warning + '22', fg: colors.warning };

  const banner = (() => {
    if (!state) return null;
    if (state.accountStatus === 'rejected') {
      return {
        bg: colors.error + '14',
        fg: colors.error,
        title: 'Registo não aprovado',
        text: `${state.rejectReason ? state.rejectReason + '. ' : ''}Corrija os documentos assinalados e envie de novo.`,
      };
    }
    if (state.accountStatus === 'pending_approval') {
      return {
        bg: colors.warning + '18',
        fg: colors.neutral[900],
        title: 'Conta a aguardar aprovação',
        text: state.missing.length
          ? 'Envie o BI, a carta de condução e o livrete da motorizada. Depois de aprovados pode aceitar entregas.'
          : 'Documentos recebidos. A equipa PedeJá está a validar a sua conta.',
      };
    }
    return null;
  })();

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.sectionTitle}>Documentos</Text>
        {loading && <ActivityIndicator size="small" color={colors.primary[500]} />}
      </View>

      {banner && (
        <View style={[styles.banner, { backgroundColor: banner.bg }]}>
          <Text style={[styles.bannerTitle, { color: banner.fg }]}>{banner.title}</Text>
          <Text style={[styles.bannerText, { color: colors.neutral[700] }]}>{banner.text}</Text>
        </View>
      )}

      {loadError && (
        <View>
          <Text style={styles.meta}>{loadError}</Text>
          <TouchableOpacity onPress={() => void load()} hitSlop={14}>
            <Text style={styles.retry}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      )}

      {state?.types.map((t) => {
        const doc = state.data.find((d) => d.type === t.type);
        const busy = busyType === t.type;
        const pill = doc ? pillColors(doc.status) : null;
        return (
          <View key={t.type} style={styles.item}>
            <View style={styles.icon}>
              <MaterialCommunityIcons
                name={(documentIcons[t.type] || 'file-document-outline') as any}
                size={20}
                color={doc ? colors.primary[500] : colors.neutral[400]}
              />
            </View>
            <View style={styles.content}>
              <Text style={styles.label}>{t.label}</Text>
              <Text style={styles.meta}>
                {doc
                  ? `Enviado em ${new Date(doc.createdAt).toLocaleDateString('pt-AO')}`
                  : t.required
                    ? 'Obrigatório'
                    : 'Opcional'}
              </Text>
              {doc?.status === 'rejected' && doc.rejectReason && (
                <Text style={styles.reason}>{doc.rejectReason}</Text>
              )}
            </View>
            <View style={styles.actions}>
              {doc && pill && (
                <View style={[styles.pill, { backgroundColor: pill.bg }]}>
                  <Text style={[styles.pillText, { color: pill.fg }]}>
                    {STATUS_LABEL[doc.status]}
                  </Text>
                </View>
              )}
              {busy ? (
                <ActivityIndicator size="small" color={colors.primary[500]} />
              ) : doc?.status === 'approved' ? null : (
                <TouchableOpacity
                  style={styles.uploadButton}
                  onPress={() => void handleUpload(t.type)}
                  accessibilityRole="button"
                  accessibilityLabel={`${doc ? 'Substituir' : 'Enviar'} ${t.label}`}
                >
                  <MaterialCommunityIcons name="upload" size={14} color={colors.primary[500]} />
                  <Text style={styles.uploadButtonText}>{doc ? 'Substituir' : 'Enviar'}</Text>
                </TouchableOpacity>
              )}
              {doc && doc.status !== 'approved' && !busy && (
                <TouchableOpacity
                  onPress={() => handleRemove(doc)}
                  hitSlop={10}
                  accessibilityLabel={`Remover ${t.label}`}
                >
                  <MaterialCommunityIcons name="close" size={18} color={colors.neutral[500]} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
