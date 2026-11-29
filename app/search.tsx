import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Header } from '../src/components/ui/Header';
import { SearchBar } from '../src/components/ui/SearchBar';
import { useAppDispatch } from '../src/store';
import { addItem } from '../src/store/cartSlice';
import { formatPrice, spacing } from '../src/theme';
import { useTheme } from '../src/hooks/useTheme';
import { useSearchAllQuery } from '../src/hooks/useApi';

interface SearchResult {
  type: 'restaurant' | 'product';
  id: string;
  name: string;
  image?: string;
  subtitle: string;
  rating?: number;
  price?: number;
  restaurantId?: string;
}

const ROW_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

/** Termos que existem no catálogo — a lista popular nunca devia devolver vazio. */
const POPULAR_TERMS = ['Pizza', 'Frango', 'Funge', 'Burger', 'Maracujá'];

export default function SearchScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchType, setSearchType] = useState<'all' | 'restaurants' | 'products'>('all');

  // Pesquisa no endpoint dedicado (restaurantes + pratos; match por nome,
  // culinária, categoria e descrição). Antes o ecrã carregava a lista de
  // restaurantes e filtrava em memória — pratos nunca apareciam.
  const { data, isFetching, isError, refetch } = useSearchAllQuery(
    { q: debouncedQuery, limit: 20 },
    { skip: debouncedQuery.trim().length === 0 },
  );

  // Debounce com cleanup — o timer não sobrevive ao unmount.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const results: SearchResult[] = useMemo(() => {
    if (!data || !debouncedQuery.trim()) return [];
    const rows: SearchResult[] = [
      ...data.restaurants.map((restaurant) => ({
        type: 'restaurant' as const,
        id: restaurant.id,
        name: restaurant.name,
        image: restaurant.image,
        subtitle: restaurant.cuisine,
        rating: restaurant.rating,
      })),
      ...data.products.map((product) => ({
        type: 'product' as const,
        id: product.id,
        name: product.name,
        image: product.image,
        subtitle: product.restaurant?.name ?? product.category,
        price: Number(product.price),
        restaurantId: product.restaurant?.id ?? product.restaurantId,
      })),
    ];
    if (searchType === 'restaurants') return rows.filter((row) => row.type === 'restaurant');
    if (searchType === 'products') return rows.filter((row) => row.type === 'product');
    return rows;
  }, [data, searchType, debouncedQuery]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        safeArea: {
          flex: 1,
          backgroundColor: colors.background,
        },
        container: {
          flex: 1,
          backgroundColor: colors.background,
        },
        searchSection: {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.neutral[200],
        },
        filterContainer: {
          flexDirection: 'row',
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          gap: spacing.sm,
        },
        filterButton: {
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: colors.neutral[200],
          backgroundColor: colors.neutral[50],
        },
        filterButtonActive: {
          backgroundColor: colors.primary[500],
          borderColor: colors.primary[500],
        },
        filterButtonText: {
          fontSize: 14,
          fontWeight: '600',
          color: colors.neutral[700],
        },
        filterButtonTextActive: {
          color: colors.white,
        },
        loadingContainer: {
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
        },
        emptyContainer: {
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: spacing.lg,
        },
        emptyTitle: {
          fontSize: 18,
          fontWeight: '700',
          color: colors.neutral[900],
          marginTop: spacing.md,
        },
        emptySubtitle: {
          fontSize: 14,
          color: colors.neutral[500],
          marginTop: spacing.sm,
        },
        resultsSection: {
          flex: 1,
          paddingHorizontal: spacing.md,
        },
        resultsTitle: {
          fontSize: 14,
          fontWeight: '600',
          color: colors.neutral[700],
          marginVertical: spacing.md,
        },
        resultsList: {
          gap: spacing.sm,
        },
        resultItem: {
          flexDirection: 'row',
          paddingVertical: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.neutral[100],
          gap: spacing.md,
        },
        resultImage: {
          width: 60,
          height: 60,
          borderRadius: 12,
          backgroundColor: colors.neutral[100],
          justifyContent: 'center',
          alignItems: 'center',
        },
        resultContent: {
          flex: 1,
          justifyContent: 'center',
        },
        productAddButton: {
          width: 44,
          height: 44,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.primary[100],
          backgroundColor: 'transparent',
          justifyContent: 'center',
          alignItems: 'center',
        },
        retryButton: {
          marginTop: spacing.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: 16,
          backgroundColor: colors.primary[500],
        },
        retryButtonText: {
          color: colors.white,
          fontWeight: '700',
        },
        resultName: {
          fontSize: 16,
          fontWeight: '700',
          color: colors.neutral[900],
          marginBottom: spacing.xs,
        },
        resultMeta: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs,
        },
        resultRating: {
          fontSize: 13,
          color: colors.neutral[600],
        },
        resultCategory: {
          fontSize: 13,
          color: colors.neutral[600],
          marginRight: spacing.sm,
        },
        resultPrice: {
          fontSize: 13,
          fontWeight: '600',
          color: colors.primary[500],
        },
        suggestionsContainer: {
          flex: 1,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.lg,
        },
        suggestionsTitle: {
          fontSize: 16,
          fontWeight: '700',
          color: colors.neutral[900],
          marginBottom: spacing.md,
        },
        suggestionsList: {
          gap: spacing.sm,
        },
        suggestionItem: {
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: spacing.sm,
          paddingHorizontal: spacing.md,
          backgroundColor: colors.neutral[50],
          borderRadius: 12,
          gap: spacing.sm,
        },
        suggestionText: {
          fontSize: 15,
          color: colors.neutral[700],
        },
      }),
    [colors],
  );

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleClear = () => {
    setSearchQuery('');
    setDebouncedQuery('');
  };

  const renderSearchResult = ({ item }: { item: SearchResult }) => {
    if (item.type === 'restaurant') {
      return (
        <TouchableOpacity
          onPress={() => router.push({ pathname: '/restaurante', params: { id: item.id } })}
          style={styles.resultItem}
          accessibilityRole="button"
          accessibilityLabel={`Abrir restaurante ${item.name}`}
        >
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.resultImage} resizeMode="cover" />
          ) : (
            <View style={styles.resultImage}>
              <MaterialCommunityIcons name="store" size={30} color={colors.primary[500]} />
            </View>
          )}
          <View style={styles.resultContent}>
            <Text style={styles.resultName}>{item.name}</Text>
            <View style={styles.resultMeta}>
              <MaterialCommunityIcons name="star" size={14} color={colors.secondary[500]} />
              <Text style={styles.resultRating}>
                {item.rating?.toFixed(1)} • {item.subtitle}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.resultItem}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.resultImage} resizeMode="cover" />
        ) : (
          <View style={styles.resultImage}>
            <MaterialCommunityIcons name="food" size={30} color={colors.primary[500]} />
          </View>
        )}
        <View style={styles.resultContent}>
          <Text style={styles.resultName}>{item.name}</Text>
          <View style={styles.resultMeta}>
            <Text style={styles.resultCategory}>{item.subtitle}</Text>
            <Text style={styles.resultPrice}>
              {item.price != null ? formatPrice(item.price) : ''}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => {
            dispatch(
              addItem({
                id: item.id,
                title: item.name,
                price: item.price ?? 0,
                image: item.image,
                restaurantId: item.restaurantId,
              }),
            );
          }}
          style={styles.productAddButton}
          hitSlop={ROW_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`Adicionar ${item.name} ao carrinho`}
        >
          <MaterialCommunityIcons name="plus" size={20} color={colors.primary[500]} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <Header title="Pesquisar" showBack onBackPress={() => router.back()} />

        <View style={styles.searchSection}>
          <SearchBar
            placeholder="Restaurantes ou pratos..."
            value={searchQuery}
            onChangeText={handleSearch}
            onClear={handleClear}
            loading={isFetching}
          />
        </View>

        <View style={styles.filterContainer}>
          {['all', 'restaurants', 'products'].map((type) => (
            <TouchableOpacity
              key={type}
              onPress={() => {
                setSearchType(type as any);
                if (searchQuery) handleSearch(searchQuery);
              }}
              style={[styles.filterButton, searchType === type && styles.filterButtonActive]}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  searchType === type && styles.filterButtonTextActive,
                ]}
              >
                {type === 'all' ? 'Tudo' : type === 'restaurants' ? 'Restaurantes' : 'Pratos'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isFetching && debouncedQuery.trim() && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary[500]} />
          </View>
        )}

        {!isFetching && isError && debouncedQuery.trim() && (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="cloud-alert" size={64} color={colors.neutral[300]} />
            <Text style={styles.emptyTitle}>Pesquisa indisponível</Text>
            <Text style={styles.emptySubtitle}>Verifica a ligação e tenta de novo.</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => refetch()}
              accessibilityRole="button"
              accessibilityLabel="Tentar pesquisar novamente"
            >
              <Text style={styles.retryButtonText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isFetching && !isError && results.length === 0 && Boolean(debouncedQuery.trim()) && (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="magnify" size={64} color={colors.neutral[300]} />
            <Text style={styles.emptyTitle}>Nenhum resultado encontrado</Text>
            <Text style={styles.emptySubtitle}>Tente outra pesquisa</Text>
          </View>
        )}

        {!isFetching && !isError && Boolean(searchQuery.trim()) && results.length > 0 && (
          <View style={styles.resultsSection}>
            <Text style={styles.resultsTitle}>
              {results.length} resultado{results.length !== 1 ? 's' : ''} encontrado
              {results.length !== 1 ? 's' : ''}
            </Text>
            <FlatList
              data={results}
              renderItem={renderSearchResult}
              keyExtractor={(item) => `${item.type}-${item.id}`}
              contentContainerStyle={styles.resultsList}
            />
          </View>
        )}

        {!isFetching && !searchQuery && (
          <View style={styles.suggestionsContainer}>
            <Text style={styles.suggestionsTitle}>Pesquisas populares</Text>
            <View style={styles.suggestionsList}>
              {POPULAR_TERMS.map((suggestion) => (
                <TouchableOpacity
                  key={suggestion}
                  onPress={() => handleSearch(suggestion)}
                  style={styles.suggestionItem}
                  accessibilityRole="button"
                  accessibilityLabel={`Pesquisar ${suggestion}`}
                >
                  <MaterialCommunityIcons name="magnify" size={16} color={colors.neutral[500]} />
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
