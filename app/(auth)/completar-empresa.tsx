import { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { getErrorMessage } from '../../lib/errors';
import { supabase } from '../../lib/supabase';

export default function CompletarEmpresaScreen() {
  const { user } = useAuth();
  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [zona, setZona] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSalvar() {
    setErro(null);

    const cnpjDigits = cnpj.replace(/\D/g, '');
    if (!razaoSocial || !zona) {
      setErro('Preencha todos os campos obrigatórios.');
      return;
    }
    if (cnpjDigits.length !== 14) {
      setErro('CNPJ precisa ter 14 dígitos.');
      return;
    }
    if (!user) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('empresas').insert({
        id: user.id,
        razao_social: razaoSocial,
        nome_fantasia: nomeFantasia || null,
        cnpj: cnpjDigits,
        zona,
      });
      if (error) throw error;

      router.replace('/');
    } catch (error) {
      setErro(getErrorMessage(error, 'Não foi possível salvar.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-white" keyboardShouldPersistTaps="handled">
      <View className="justify-center px-6 py-16">
        <Text className="mb-2 text-center text-2xl font-bold text-primary-dark">
          Finalize seu cadastro
        </Text>
        <Text className="mb-8 text-center text-sm text-gray-600">
          Faltam os dados da sua empresa pra continuar.
        </Text>

        <TextInput
          className="mb-4 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="Razão social"
          value={razaoSocial}
          onChangeText={setRazaoSocial}
        />

        <TextInput
          className="mb-4 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="Nome fantasia (opcional)"
          value={nomeFantasia}
          onChangeText={setNomeFantasia}
        />

        <TextInput
          className="mb-4 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="CNPJ (só números)"
          keyboardType="number-pad"
          maxLength={18}
          value={cnpj}
          onChangeText={setCnpj}
        />

        <TextInput
          className="mb-2 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="Zona (ex.: Zona Sul)"
          value={zona}
          onChangeText={setZona}
        />

        {erro ? <Text className="mb-4 text-sm text-red-600">{erro}</Text> : null}

        <TouchableOpacity
          className="mb-6 mt-4 items-center rounded-lg bg-primary py-3"
          disabled={loading}
          onPress={handleSalvar}
        >
          <Text className="text-base font-semibold text-white">
            {loading ? 'Salvando...' : 'Salvar'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
