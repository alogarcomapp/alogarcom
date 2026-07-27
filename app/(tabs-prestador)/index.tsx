import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';

import { useAuth } from '../../lib/auth';
import { getErrorMessage } from '../../lib/errors';
import { supabase } from '../../lib/supabase';

type Especialidade = 'garcom' | 'camareira';

type ChamadoDisponivel = {
  id: string;
  especialidade: Especialidade;
  zona: string;
  valor: number;
};

export default function ChamadosPrestadorScreen() {
  const { user } = useAuth();
  const [chamados, setChamados] = useState<ChamadoDisponivel[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [aceitandoId, setAceitandoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!user) return;
    setCarregando(true);

    const { data: prestador } = await supabase
      .from('prestadores')
      .select('zonas')
      .eq('id', user.id)
      .single();

    const minhasZonas = (prestador?.zonas as string[] | undefined) ?? [];

    const { data, error } = await supabase
      .from('chamados')
      .select('id, especialidade, zona, valor')
      .eq('status', 'aberto')
      .order('created_at', { ascending: false });

    if (!error && data) {
      const relevantes = (data as ChamadoDisponivel[]).filter((chamado) =>
        minhasZonas.length === 0 ? true : minhasZonas.includes(chamado.zona)
      );
      setChamados(relevantes);
    }
    setCarregando(false);
  }, [user]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function handleAceitar(chamadoId: string) {
    if (!user) return;
    setAviso(null);
    setAceitandoId(chamadoId);
    try {
      const { data, error } = await supabase
        .from('chamados')
        .update({ prestador_id: user.id, status: 'aceito', aceito_em: new Date().toISOString() })
        .eq('id', chamadoId)
        .eq('status', 'aberto')
        .is('prestador_id', null)
        .select()
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        setAviso('Esse chamado já foi aceito por outro prestador.');
        await carregar();
        return;
      }

      await supabase.from('prestadores').update({ status: 'ocupado' }).eq('id', user.id);
      await carregar();
    } catch (error) {
      setAviso(getErrorMessage(error, 'Não foi possível aceitar o chamado.'));
    } finally {
      setAceitandoId(null);
    }
  }

  return (
    <FlatList
      className="flex-1 bg-white"
      contentContainerStyle={{ padding: 24 }}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} />}
      data={chamados}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View className="mb-4">
          <Text className="mb-2 text-xl font-bold text-primary-dark">Chamados disponíveis</Text>
          {aviso ? <Text className="mb-2 text-sm text-red-600">{aviso}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        !carregando ? (
          <Text className="text-center text-base text-gray-600">
            Nenhum chamado disponível agora.
          </Text>
        ) : null
      }
      renderItem={({ item }) => (
        <View className="mb-3 rounded-lg border border-primary-light p-4">
          <Text className="text-base font-semibold text-primary-dark">
            {item.especialidade === 'garcom' ? 'Garçom' : 'Camareira'} · {item.zona}
          </Text>
          <Text className="text-sm text-gray-600">R$ {Number(item.valor).toFixed(2)}</Text>
          <TouchableOpacity
            className="mt-3 items-center rounded-lg bg-primary py-2"
            disabled={aceitandoId === item.id}
            onPress={() => handleAceitar(item.id)}
          >
            <Text className="text-sm font-semibold text-white">
              {aceitandoId === item.id ? 'Aceitando...' : 'Aceitar'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    />
  );
}
