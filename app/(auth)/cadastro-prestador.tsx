import { useState } from 'react';
import { router, Link } from 'expo-router';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { getErrorMessage } from '../../lib/errors';

export default function CadastroPrestadorScreen() {
  const { signUp } = useAuth();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aguardandoConfirmacao, setAguardandoConfirmacao] = useState(false);

  async function handleCadastrar() {
    setErro(null);

    if (!nome || !email || !senha) {
      setErro('Preencha todos os campos obrigatórios.');
      return;
    }

    setLoading(true);
    try {
      const { session } = await signUp({ email, password: senha, role: 'prestador', nome });

      if (!session) {
        setAguardandoConfirmacao(true);
        return;
      }

      router.replace('/completar-prestador');
    } catch (error) {
      setErro(getErrorMessage(error, 'Não foi possível cadastrar.'));
    } finally {
      setLoading(false);
    }
  }

  if (aguardandoConfirmacao) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-white px-6">
        <Text className="text-xl font-bold text-primary-dark">Confirme seu e-mail</Text>
        <Text className="text-center text-base text-gray-600">
          Enviamos um link de confirmação pra {email}. Confirme e depois faça login — na primeira
          vez vamos pedir seus dados de prestador.
        </Text>
        <Link href="/login" className="text-sm font-semibold text-accent">
          Voltar pro login
        </Link>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-white" keyboardShouldPersistTaps="handled">
      <View className="justify-center px-6 py-16">
        <Text className="mb-8 text-center text-2xl font-bold text-primary-dark">
          Cadastro de prestador
        </Text>

        <TextInput
          className="mb-4 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="Seu nome"
          value={nome}
          onChangeText={setNome}
        />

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
          autoComplete="new-password"
          value={senha}
          onChangeText={setSenha}
        />

        {erro ? <Text className="mb-4 text-sm text-red-600">{erro}</Text> : null}

        <TouchableOpacity
          className="mb-6 mt-4 items-center rounded-lg bg-primary py-3"
          disabled={loading}
          onPress={handleCadastrar}
        >
          <Text className="text-base font-semibold text-white">
            {loading ? 'Cadastrando...' : 'Cadastrar'}
          </Text>
        </TouchableOpacity>

        <Link href="/login" className="text-center text-sm font-semibold text-accent">
          Voltar pro login
        </Link>
      </View>
    </ScrollView>
  );
}
