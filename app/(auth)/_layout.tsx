import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="profile-select" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      {/* order-success saiu deste grupo: é uma rota autenticada do fluxo
          cliente. Aqui o guard `!isAuthenticated` a bloqueava (bug:
          pós-pagamento nunca mostrava sucesso). Vive agora em /order-success. */}
    </Stack>
  );
}
