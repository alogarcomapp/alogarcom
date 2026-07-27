import { Tabs } from 'expo-router';

export default function TabsPrestadorLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#0F6E56' }}>
      <Tabs.Screen name="index" options={{ title: 'Chamados' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
