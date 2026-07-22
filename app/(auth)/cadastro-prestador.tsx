import { Link } from 'expo-router';
import { Text, View } from 'react-native';

export default function CadastroPrestadorScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-white px-6">
      <Text className="text-xl font-bold text-primary-dark">Cadastro de prestador</Text>
      <Text className="text-center text-base text-gray-600">Em construção.</Text>
      <Link href="/login" className="text-sm font-semibold text-accent">
        Voltar pro login
      </Link>
    </View>
  );
}
