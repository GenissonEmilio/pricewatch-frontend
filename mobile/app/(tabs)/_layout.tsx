import { Stack } from 'expo-router';

export default function AppStackLayout() {
  return <Stack screenOptions={{ headerShown: true, headerBackTitle: 'Voltar' }}>
    <Stack.Screen name="(main)" options={{ headerShown: false }} />
    <Stack.Screen name="produto/[productId]" options={{ title: 'Produto' }} />
    <Stack.Screen name="historico/[productId]" options={{ title: 'Histórico' }} />
    <Stack.Screen name="alerta" options={{ title: 'Alerta' }} />
    <Stack.Screen name="login" options={{ title: 'Entrar' }} />
    <Stack.Screen name="cadastro" options={{ title: 'Cadastro' }} />
  </Stack>;
}
