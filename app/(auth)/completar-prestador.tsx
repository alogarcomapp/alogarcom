import { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { getErrorMessage } from '../../lib/errors';
import { supabase } from '../../lib/supabase';

type Especialidade = 'garcom' | 'camareira';

export default function CompletarPrestadorScreen() {
  const { user } = useAuth();
  const [especialidade, setEspecialidade] = useState<Especialidade>('garcom');
  const [zonas, setZonas] = useState('');
  const [chavePix, setChavePix] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleSalvar() {
    setErro(null);

    const zonasArray = zonas
      .split(',')
      .map((zona) => zona.trim())
      .filter(Boolean);

    if (zonasArray.length === 0) {
      setErro('Informe pelo menos uma zona.');
      return;
    }
    if (!user) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('prestadores').insert({
        id: user.id,
        especialidade,
        zonas: zonasArray,
        chave_pix: chavePix || null,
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
          Faltam os seus dados de prestador pra continuar.
        </Text>

        <Text className="mb-2 text-sm font-semibold text-gray-600">Especialidade</Text>
        <View className="mb-4 flex-row gap-3">
          <TouchableOpacity
            className={`flex-1 items-center rounded-lg border py-3 ${
              especialidade === 'garcom' ? 'border-primary bg-primary-light' : 'border-primary-light'
            }`}
            onPress={() => setEspecialidade('garcom')}
          >
            <Text className="text-base font-semibold text-primary-dark">Garçom</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={`flex-1 items-center rounded-lg border py-3 ${
              especialidade === 'camareira'
                ? 'border-primary bg-primary-light'
                : 'border-primary-light'
            }`}
            onPress={() => setEspecialidade('camareira')}
          >
            <Text className="text-base font-semibold text-primary-dark">Camareira</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          className="mb-4 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="Zonas de atuação (separadas por vírgula)"
          value={zonas}
          onChangeText={setZonas}
        />

        <TextInput
          className="mb-2 rounded-lg border border-primary-light px-4 py-3 text-base"
          placeholder="Chave Pix (opcional)"
          value={chavePix}
          onChangeText={setChavePix}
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
