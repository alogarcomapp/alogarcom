import { router } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';

export default function PerfilPrestadorScreen() {
  const { user, signOut } = useAuth();

  async function handleSair() {
    await signOut();
    router.replace('/login');
  }

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-white px-6">
      <Text className="text-xl font-bold text-primary-dark">Perfil</Text>
      <Text className="text-center text-base text-gray-600">{user?.email}</Text>
      <TouchableOpacity className="items-center rounded-lg bg-primary px-6 py-3" onPress={handleSair}>
        <Text className="text-base font-semibold text-white">Sair</Text>
      </TouchableOpacity>
    </View>
  );
}
