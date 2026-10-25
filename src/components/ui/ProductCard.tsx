import React, { useMemo } from 'react';
import { TouchableOpacity, View, Image, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { spacing } from '../../theme';
import { useTheme } from '../../hooks/useTheme';

interface ProductCardProps {
  title: string;
  description?: string;
  price: string;
  image?: string;
  badge?: string;
  isFeatured?: boolean;
  onAdd?: () => void;
  onPress?: () => void;
  isAvailable?: boolean;
}

export function ProductCard({
  title,
  description,
  price,
  image,
  badge,
  isFeatured,
  onAdd,
  onPress,
  isAvailable = true,
}: ProductCardProps) {
  const { colors } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        card: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 12,
          padding: spacing.md,
          flexDirection: 'row',
          gap: spacing.md,
          borderWidth: 1,
          borderColor: colors.surfaceContainer,
        },
        content: {
          flex: 1,
          flexDirection: 'row',
          justifyContent: 'space-between',
        },
        textContainer: {
          flex: 1,
          justifyContent: 'center',
        },
        imageContainer: {
          width: 100,
          height: 100,
          borderRadius: 8,
          overflow: 'hidden',
          position: 'relative',
        },
        image: {
          width: '100%',
          height: '100%',
          resizeMode: 'cover',
        },
        title: {
          fontSize: 16,
          fontWeight: '600',
          color: colors.onSurface,
        },
        description: {
          fontSize: 12,
          color: colors.neutral[500],
        },
        price: {
          fontSize: 18,
          fontWeight: '700',
          color: colors.onSurface,
        },
        addButtonSmall: {
          position: 'absolute',
          bottom: -8,
          right: -8,
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors.primary[500],
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: colors.surfaceContainerLowest,
        },
        featuredCard: {
          backgroundColor: colors.surfaceContainerLowest,
          borderRadius: 12,
          overflow: 'hidden',
          flexDirection: 'row',
          borderWidth: 1,
          borderColor: colors.surfaceContainer,
        },
        featuredImageContainer: {
          width: '50%',
          height: 180,
          position: 'relative',
        },
        featuredImage: {
          width: '100%',
          height: '100%',
          resizeMode: 'cover',
        },
        featuredContent: {
          flex: 1,
          padding: spacing.md,
          justifyContent: 'space-between',
        },
        featuredTitle: {
          fontSize: 20,
          fontWeight: '700',
          color: colors.onSurface,
        },
        featuredDescription: {
          fontSize: 14,
          color: colors.neutral[500],
          marginTop: spacing.sm,
        },
        badge: {
          position: 'absolute',
          top: spacing.sm,
          left: spacing.sm,
          backgroundColor: colors.secondary[500],
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
          borderRadius: 6,
        },
        badgeText: {
          fontSize: 12,
          fontWeight: '600',
          color: colors.surfaceContainerLowest,
        },
        priceRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: spacing.lg,
        },
        featuredPrice: {
          fontSize: 20,
          fontWeight: '700',
          color: colors.onSurface,
        },
        addButton: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          backgroundColor: colors.primary[500],
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: 20,
        },
        addButtonText: {
          fontSize: 14,
          fontWeight: '600',
          color: colors.white,
        },
        disabled: {
          opacity: 0.6,
        },
        imagePlaceholder: {
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceContainer,
        },
        soldOut: {
          fontSize: 14,
          color: colors.neutral[500],
        },
      }),
    [colors],
  );

  if (isFeatured) {
    return (
      <TouchableOpacity
        style={[styles.featuredCard, !isAvailable && styles.disabled]}
        onPress={isAvailable ? onPress : undefined}
        disabled={!isAvailable}
        accessibilityLabel={`${title}${isAvailable ? '' : ' — esgotado'}`}
      >
        <View style={[styles.featuredImageContainer, styles.imagePlaceholder]}>
          {image ? (
            <Image source={{ uri: image }} style={styles.featuredImage} />
          ) : (
            <MaterialCommunityIcons name="food-outline" size={40} color={colors.neutral[400]} />
          )}
          {badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          )}
        </View>
        <View style={styles.featuredContent}>
          <Text style={styles.featuredTitle}>{title}</Text>
          <Text style={styles.featuredDescription} numberOfLines={3}>
            {description}
          </Text>
          <View style={styles.priceRow}>
            <Text style={styles.featuredPrice}>{price}</Text>
            {isAvailable ? (
              <TouchableOpacity
                style={styles.addButton}
                onPress={onAdd}
                accessibilityRole="button"
                accessibilityLabel={`Adicionar ${title} ao carrinho`}
              >
                <MaterialCommunityIcons name="plus" size={20} color={colors.white} />
                <Text style={styles.addButtonText}>Adicionar</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.soldOut}>Esgotado</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.card, !isAvailable && styles.disabled]}
      onPress={isAvailable ? onPress : undefined}
      disabled={!isAvailable}
      accessibilityLabel={`${title}, ${price}${isAvailable ? '' : ' — esgotado'}`}
    >
      <View style={styles.content}>
        <View style={styles.textContainer}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
          {isAvailable ? (
            <Text style={styles.price}>{price}</Text>
          ) : (
            <Text style={styles.soldOut}>Esgotado</Text>
          )}
        </View>
        <View style={[styles.imageContainer, styles.imagePlaceholder]}>
          {image ? (
            <Image source={{ uri: image }} style={styles.image} />
          ) : (
            <MaterialCommunityIcons name="food-outline" size={32} color={colors.neutral[400]} />
          )}
          {isAvailable && (
            <TouchableOpacity
              style={styles.addButtonSmall}
              onPress={onAdd}
              accessibilityRole="button"
              accessibilityLabel={`Adicionar ${title} ao carrinho`}
            >
              <MaterialCommunityIcons name="plus" size={20} color={colors.white} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}
