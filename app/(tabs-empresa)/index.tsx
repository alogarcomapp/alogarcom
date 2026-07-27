import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { getErrorMessage } from '../../lib/errors';
import { supabase } from '../../lib/supabase';

type Especialidade = 'garcom' | 'camareira';
type ChamadoStatus = 'aberto' | 'aceito' | 'em_andamento' | 'finalizado' | 'cancelado';

type Chamado = {
  id: string;
  especialidade: Especialidade;
  zona: string;
  valor: number;
  status: ChamadoStatus;
};

const STATUS_LABEL: Record<ChamadoStatus, string> = {
  aberto: 'Aberto',
  aceito: 'Aceito',
  em_andamento: 'Em andamento',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

export default function ChamadosEmpresaScreen() {
  const { user } = useAuth();
  const [especialidade, setEspecialidade] = useState<Especialidade>('garcom');
  const [zona, setZona] = useState('');
  const [valor, setValor] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [chamados, setChamados] = useState<Chamado[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregarChamados = useCallback(async () => {
    if (!user) return;
    setCarregando(true);
    const { data, error } = await supabase
      .from('chamados')
      .select('id, especialidade, zona, valor, status')
      .eq('empresa_id', user.id)
      .order('created_at', { ascending: false });

    if (!error && data) setChamados(data as Chamado[]);
    setCarregando(false);
  }, [user]);

  useEffect(() => {
    carregarChamados();

    if (!user) return;
    supabase
      .from('empresas')
      .select('zona')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        if (data?.zona) setZona((atual) => atual || data.zona);
      });
  }, [carregarChamados, user]);

  async function handleAbrirChamado() {
    setErro(null);

    const valorNumero = Number(valor.replace(',', '.'));
    if (!zona || !valorNumero || valorNumero <= 0) {
      setErro('Preencha zona e valor (maior que zero).');
      return;
    }
    if (!user) return;

    setEnviando(true);
    try {
      const { error } = await supabase.from('chamados').insert({
        empresa_id: user.id,
        especialidade,
        zona,
        valor: valorNumero,
        horario: new Date().toISOString(),
      });
      if (error) throw error;

      setValor('');
      await carregarChamados();
    } catch (error) {
      setErro(getErrorMessage(error, 'Não foi possível abrir o chamado.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <FlatList
      className="flex-1 bg-white"
      contentContainerStyle={{ padding: 24 }}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregarChamados} />}
      data={chamados}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View className="mb-6">
          <Text className="mb-4 text-xl font-bold text-primary-dark">Abrir chamado</Text>

          <Text className="mb-2 text-sm font-semibold text-gray-600">Especialidade</Text>
          <View className="mb-4 flex-row gap-3">
            <TouchableOpacity
              className={`flex-1 items-center rounded-lg border py-3 ${
                especialidade === 'garcom'
                  ? 'border-primary bg-primary-light'
                  : 'border-primary-light'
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
            placeholder="Zona"
            value={zona}
            onChangeText={setZona}
          />

          <TextInput
            className="mb-2 rounded-lg border border-primary-light px-4 py-3 text-base"
            placeholder="Valor (R$)"
            keyboardType="decimal-pad"
            value={valor}
            onChangeText={setValor}
          />

          {erro ? <Text className="mb-2 text-sm text-red-600">{erro}</Text> : null}

          <TouchableOpacity
            className="mt-2 items-center rounded-lg bg-primary py-3"
            disabled={enviando}
            onPress={handleAbrirChamado}
          >
            <Text className="text-base font-semibold text-white">
              {enviando ? 'Abrindo...' : 'Abrir chamado'}
            </Text>
          </TouchableOpacity>

          <Text className="mb-2 mt-8 text-lg font-bold text-primary-dark">Meus chamados</Text>
        </View>
      }
      ListEmptyComponent={
        !carregando ? (
          <Text className="text-center text-base text-gray-600">Nenhum chamado ainda.</Text>
        ) : null
      }
      renderItem={({ item }) => (
        <View className="mb-3 rounded-lg border border-primary-light p-4">
          <Text className="text-base font-semibold text-primary-dark">
            {item.especialidade === 'garcom' ? 'Garçom' : 'Camareira'} · {item.zona}
          </Text>
          <Text className="text-sm text-gray-600">R$ {Number(item.valor).toFixed(2)}</Text>
          <Text className="mt-1 text-sm font-semibold text-accent">
            {STATUS_LABEL[item.status]}
          </Text>
        </View>
      )}
    />
  );
}
