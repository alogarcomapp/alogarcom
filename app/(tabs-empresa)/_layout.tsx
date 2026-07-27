import { Tabs } from 'expo-router';

export default function TabsEmpresaLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#0F6E56' }}>
      <Tabs.Screen name="index" options={{ title: 'Chamados' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
