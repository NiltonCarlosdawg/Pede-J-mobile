import React from 'react';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View, Text, TouchableOpacity, StyleSheet, Platform, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';
import { NotificationBell } from './NotificationBell';

interface HeaderProps {
  showBack?: boolean;
  title?: string;
  cartItems?: number;
  showAvatar?: boolean;
  showLogo?: boolean;
  avatarUrl?: string;
  onBackPress?: () => void;
  showNotifications?: boolean;
  showCart?: boolean;
}

export function Header({
  showBack = false,
  title,
  cartItems = 0,
  showAvatar = false,
  showLogo = false,
  avatarUrl,
  onBackPress,
  showNotifications = false,
  showCart = false,
}: HeaderProps) {
  const router = useRouter() as any;
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Platform.OS === 'android' ? insets.top : 0,
          backgroundColor: colors.surface,
          borderBottomColor: colors.neutral[100],
        },
      ]}
    >
      <View style={styles.leftSection}>
        {showBack ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBackPress || (() => router.back())}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.onSurface} />
          </TouchableOpacity>
        ) : null}
        {title ? (
          <Text style={[styles.title, { color: colors.onSurface }]} numberOfLines={1}>
            {title}
          </Text>
        ) : showLogo ? (
          <Image
            source={require('../../../assets/images/P.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        ) : null}
      </View>

      <View style={styles.rightSection}>
        {showNotifications && <NotificationBell />}

        {showCart && (
          <TouchableOpacity
            style={styles.cartIconButton}
            onPress={() => router.push('/carrinho')}
            accessibilityRole="button"
            accessibilityLabel={
              cartItems > 0
                ? `Carrinho, ${cartItems} ${cartItems === 1 ? 'item' : 'itens'}`
                : 'Carrinho, vazio'
            }
          >
            <MaterialCommunityIcons name="cart" size={24} color={colors.primary[500]} />
            {cartItems > 0 && (
              <View style={[styles.cartDot, { backgroundColor: colors.primary[500] }]}>
                <Text style={[styles.cartDotText, { color: colors.white }]}>{cartItems}</Text>
              </View>
            )}
          </TouchableOpacity>
        )}

        {showAvatar ? (
          <TouchableOpacity
            style={styles.avatarButton}
            // Caminho explícito: três grupos têm `perfil` (tabs/delivery/restaurant);
            // relativo '/perfil' podia resolver ao do entregador.
            onPress={() => router.push('/(tabs)/perfil' as never)}
            accessibilityRole="button"
            accessibilityLabel="Abrir o meu perfil"
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <MaterialCommunityIcons name="account-circle" size={36} color={colors.primary[500]} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  leftSection: {
    flex: 1,
    justifyContent: 'center',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  cartIconButton: {
    position: 'relative',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartDotText: {
    fontSize: 10,
    fontWeight: '700',
  },
  avatarButton: {
    padding: spacing.xs,
  },
  avatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  logoImage: {
    width: 96,
    height: 28,
    alignSelf: 'flex-start',
  },
});
