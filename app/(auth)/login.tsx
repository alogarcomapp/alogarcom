import { useState } from 'react';
import { Link, router } from 'expo-router';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { getErrorMessage } from '../../lib/errors';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleEntrar() {
    setErro(null);
    setLoading(true);
    try {
      await signIn(email, senha);
      router.replace('/');
    } catch (error) {
      setErro(getErrorMessage(error, 'Não foi possível entrar.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View className="flex-1 justify-center bg-white px-6">
      <Text className="mb-8 text-center text-2xl font-bold text-primary-dark">Alô Garçom</Text>

      <TextInput
        className="mb-4 rounded-lg border border-primary-light px-4 py-3 text-base"
        placeholder="E-mail"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        className="mb-2 rounded-lg border border-primary-light px-4 py-3 text-base"
        placeholder="Senha"
        secureTextEntry
        autoComplete="password"
        value={senha}
        onChangeText={setSenha}
      />

      {erro ? <Text className="mb-4 text-sm text-red-600">{erro}</Text> : null}

      <TouchableOpacity
        className="mb-6 items-center rounded-lg bg-primary py-3"
        disabled={loading}
        onPress={handleEntrar}
      >
        <Text className="text-base font-semibold text-white">
          {loading ? 'Entrando...' : 'Entrar'}
        </Text>
      </TouchableOpacity>

      <Text className="mb-2 text-center text-sm text-gray-600">Ainda não tem conta? Cadastre-se:</Text>

      <View className="flex-row justify-center gap-6">
        <Link href="/cadastro-empresa" className="text-sm font-semibold text-accent">
          Sou empresa
        </Link>
        <Link href="/cadastro-prestador" className="text-sm font-semibold text-accent">
          Sou prestador
        </Link>
      </View>
    </View>
  );
}
