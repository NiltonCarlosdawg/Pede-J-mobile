import FontAwesome from '@expo/vector-icons/FontAwesome';
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
  Stack,
  usePathname,
  useRouter,
} from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StatusBar, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button as UiButton } from '../src/components/ui/Button';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import { AnimatedSplashScreen } from '../src/components/ui/SplashScreen';
import {
  loadSession,
  clearStoredSession,
  saveSession,
  onSessionChange,
} from '../src/services/session';
import { initializeNotifications, setupNotificationListener } from '../src/services/notifications';
import {
  initializeVoip,
  maybeHandleVoipNotificationData,
  subscribeVoipEvents,
} from '../src/services/voip';
import '../src/services/sentry';
import { store, useAppDispatch, useAppSelector } from '../src/store';
import { apiSlice } from '../src/services/apiSlice';
import { clearSession } from '../src/store/authSlice';
import { addNotification } from '../src/store/notificationsSlice';
import { hydratePaymentMethods } from '../src/store/paymentMethodsSlice';
import { hydrateCart } from '../src/store/cartSlice';
import { ThemeProvider, useTheme } from '../src/hooks/useTheme';

(Text as any).defaultProps = (Text as any).defaultProps || {};
(Text as any).defaultProps.style = { fontFamily: 'Arvo' };

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    'Arvo-Regular': require('../assets/fonts/Arvo-Regular.ttf'),
    'Arvo-Bold': require('../assets/fonts/Arvo-Bold.ttf'),
    'Arvo-Italic': require('../assets/fonts/Arvo-Italic.ttf'),
    'Arvo-BoldItalic': require('../assets/fonts/Arvo-BoldItalic.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  if (!loaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ThemeProvider>
          <RootLayoutNav />
        </ThemeProvider>
      </Provider>
    </SafeAreaProvider>
  );
}

function RootLayoutNav() {
  const { colors } = useTheme();
  const dispatch = useAppDispatch();
  const { initialized } = useAppSelector((state) => state.auth);
  const [isLoading, setIsLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [bootError, setBootError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        setBootError(false);
        const session = await loadSession();
        if (session) {
          const data = await dispatch(
            apiSlice.endpoints.getProfile.initiate(undefined, { forceRefetch: true }),
          ).unwrap();
          if (!isMounted) return;
          const current = await loadSession();
          if (current)
            await saveSession({
              ...current,
              user: (data as { user?: typeof data }).user ?? data,
            });
        } else if (isMounted) dispatch(clearSession());
        if (isMounted) setIsLoading(false);
      } catch (error) {
        if (!isMounted) return;
        const status =
          typeof error === 'object' && error !== null && 'status' in error
            ? (error as { status: unknown }).status
            : undefined;
        if (status === 401 || status === 403) {
          await clearStoredSession();
          setIsLoading(false);
        } else {
          setBootError(true);
          await SplashScreen.hideAsync();
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [dispatch, attempt]);

  useEffect(
    () =>
      onSessionChange(() => {
        store.dispatch(apiSlice.util.resetApiState());
      }),
    [],
  );

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
    SplashScreen.hideAsync();
  }, []);

  if (bootError)
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          gap: 8,
          backgroundColor: colors.background,
        }}
      >
        <MaterialCommunityIcons
          name="cloud-alert"
          size={48}
          color={colors.primary[500]}
          style={{ marginBottom: 8 }}
        />
        <Text style={{ fontSize: 20, fontWeight: '700', color: colors.onSurface }}>
          Não foi possível iniciar
        </Text>
        <Text
          style={{
            fontSize: 14,
            textAlign: 'center',
            color: colors.neutral[500],
            marginBottom: 16,
          }}
        >
          Não foi possível verificar a sessão. Verifica a ligação e tenta de novo.
        </Text>
        <View style={{ gap: 12, alignSelf: 'stretch' }}>
          <UiButton
            title="Tentar novamente"
            onPress={() => setAttempt((value) => value + 1)}
          />
          <Text
            style={{
              textAlign: 'center',
              paddingVertical: 16,
              fontSize: 15,
              fontWeight: '600',
              color: colors.neutral[500],
            }}
            onPress={() => {
              void clearStoredSession().then(() => {
                setBootError(false);
                setIsLoading(false);
              });
            }}
          >
            Entrar com outra conta
          </Text>
        </View>
      </View>
    );

  const isReady = !isLoading && initialized;

  return (
    <>
      {showSplash && <AnimatedSplashScreen isReady={isReady} onComplete={handleSplashComplete} />}
      {/* O navigator só monta com a sessão resolvida: sem isto, a primeira
          avaliação dos guards rebenta deep links autenticados. */}
      {!showSplash && <RootLayoutNavContent />}
    </>
  );
}

function RootLayoutNavContent() {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => Boolean(state.auth.token));
  const role = useAppSelector((state) => state.auth.role);
  const { isDark, colors } = useTheme();

  // Rotas do grupo (auth) — só visíveis sem sessão. O grupo deixa de existir
  // depois de mover order-success para raiz (fluxo cliente autenticado).
  const AUTH_PATHS = ['/onboarding', '/profile-select', '/login', '/register', '/forgot'];
  const isAuthPath = Boolean(pathname && AUTH_PATHS.some((p) => pathname.startsWith(p)));
  const booted = useAppSelector((state) => state.auth.initialized);

  useEffect(() => {
    // Restaura o carrinho salvo no boot (independe de sessão, como favoritos/tema).
    dispatch(hydrateCart());
  }, [dispatch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    let offVoip: (() => void) | undefined;
    dispatch(hydratePaymentMethods());
    void initializeNotifications().catch(() => undefined);
    void initializeVoip().catch(() => undefined);
    // Eventos de chamada (incoming_call / call_missed) via Socket.IO.
    void subscribeVoipEvents()
      .then((off) => {
        if (cancelled) off();
        else offVoip = off;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      offVoip?.();
    };
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    // Redireciona só quando a rota actual pertence ao grupo errado — e nunca
    // antes do estado de auth estar hidratado (senão o deep link dá um salto
    // pelo login e perde o destino).
    if (!booted) return;
    if (!isAuthenticated) {
      if (!isAuthPath) router.replace('/(auth)/login' as never);
      return;
    }
    if (isAuthPath) {
      if (role === 'delivery') router.replace('/(delivery)' as never);
      else if (role === 'restaurant') router.replace('/(restaurant)' as never);
      else router.replace('/(tabs)' as never);
      return;
    }
    // "/" é ambíguo: (delivery)/index e (tabs)/index partilham o mesmo URL e a
    // ordem do sistema de ficheiros daria prioridade a (delivery). O replace
    // mantém o URL "/" mas garante o grupo certo para a role.
    if (pathname === '/') {
      if (role === 'delivery') router.replace('/(delivery)' as never);
      else if (role === 'restaurant') router.replace('/(restaurant)' as never);
      else router.replace('/(tabs)' as never);
    }
  }, [isAuthenticated, role, isAuthPath, booted, router, pathname]);

  // Listen for notifications and add them to the store (native only)
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const cleanup = setupNotificationListener((notification: any) => {
      const { title, body, data } = notification.request.content;
      maybeHandleVoipNotificationData(data);
      dispatch(
        addNotification({
          id: notification.request.identifier,
          type: (data?.type as any) || 'system',
          title: title || 'Notificação',
          body: body || '',
          data: data || {},
          read: false,
          createdAt: new Date().toISOString(),
        }),
      );
    });

    return cleanup;
  }, [dispatch]);

  return (
    <NavigationThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
        translucent={false}
      />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        {/* Guards de papel/sessão vivem no efeito de redirect em cima — os
            Stack.Protected avaliavam antes da hidratação da sessão e
            rebentavam deep links (ex.: /perfil → bounce para a home). */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="restaurante" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen name="carrinho" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="checkout" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="endereco" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="search" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen
          name="payment-methods"
          options={{ headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen name="chat" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="avaliacao" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen
          name="avaliacao-entregador"
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen
          name="payment-flow"
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen
          name="order-success"
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen name="promocoes" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen name="conta" options={{ headerShown: false, presentation: 'card' }} />
        <Stack.Screen
          name="produto-modal"
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen
          name="notifications"
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen
          name="call"
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(delivery)" options={{ headerShown: false }} />
        <Stack.Screen name="(restaurant)" options={{ headerShown: false }} />
      </Stack>
    </NavigationThemeProvider>
  );
}
