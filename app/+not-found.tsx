import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Link, Stack, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../src/hooks/useTheme';
import { spacing, typography } from '../src/theme';

export default function NotFoundScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.gutter,
      backgroundColor: colors.background,
    },
    iconWrap: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary[50],
      marginBottom: spacing.lg,
    },
    title: {
      ...typography.h2,
      color: colors.onSurface,
      marginBottom: spacing.sm,
      textAlign: 'center',
    },
    subtitle: {
      ...typography.bodySm,
      color: colors.neutral[500],
      textAlign: 'center',
      marginBottom: spacing.xl,
    },
    link: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      minHeight: 44,
      justifyContent: 'center',
    },
    linkText: {
      ...typography.bodyMd,
      fontWeight: '600',
      color: colors.primary[500],
    },
  });

  return (
    <>
      <Stack.Screen options={{ title: 'Página não encontrada' }} />
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons name="compass-off" size={44} color={colors.primary[500]} />
        </View>
        <Text style={styles.title}>Página não encontrada</Text>
        <Text style={styles.subtitle}>
          Esta ligação pode estar desatualizada. Volta ao início para continuar o teu pedido.
        </Text>
        <Link href="/(tabs)" style={styles.link} onPress={() => router.replace('/(tabs)')}>
          <Text style={styles.linkText}>Voltar ao início</Text>
        </Link>
      </SafeAreaView>
    </>
  );
}
