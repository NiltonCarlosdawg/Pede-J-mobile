import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TrackingMap } from '../../components/ui/TrackingMap';
import { useTheme } from '../../hooks/useTheme';
import type { Coordinates } from '../../services/location';

interface TrackingMapSectionProps {
  hasRoute: boolean;
  restaurantLocation: Coordinates | null;
  customerLocation: Coordinates | null;
  driverLocation: Coordinates | null;
  /** Só desenha o marcador do entregador com posição real (não com a origem como fallback). */
  hasRealLocation: boolean;
}

export function TrackingMapSection({
  hasRoute,
  restaurantLocation,
  customerLocation,
  driverLocation,
  hasRealLocation,
}: TrackingMapSectionProps) {
  const { colors } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        mapContainer: {
          height: 300,
          position: 'relative',
        },
      }),
    [],
  );

  return (
    <View style={styles.mapContainer}>
      {hasRoute ? (
        <TrackingMap
          restaurantLocation={restaurantLocation!}
          customerLocation={customerLocation!}
          // Sem posição real do entregador o marcador não é desenhado: o
          // fallback da rota usa a origem e empilhava "Entregador" sobre
          // "Restaurante".
          driverLocation={hasRealLocation ? driverLocation : null}
        />
      ) : (
        <View
          style={{
            flex: 1,
            backgroundColor: colors.surfaceContainer,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <MaterialCommunityIcons name="map-marker-off" size={32} color={colors.neutral[400]} />
          <Text style={{ color: colors.neutral[500], textAlign: 'center', paddingHorizontal: 24 }}>
            Rota indisponível — ainda sem dados de localização do restaurante e do cliente.
          </Text>
        </View>
      )}
    </View>
  );
}
