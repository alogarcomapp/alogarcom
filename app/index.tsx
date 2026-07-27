import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

export default function Index() {
  const { session, role, loading } = useAuth();
  const [checandoPerfil, setChecandoPerfil] = useState(true);
  const [perfilCompleto, setPerfilCompleto] = useState(false);

  useEffect(() => {
    if (loading || !session || !role) {
      setChecandoPerfil(false);
      return;
    }

    const tabela = role === 'empresa' ? 'empresas' : 'prestadores';
    let cancelado = false;

    supabase
      .from(tabela)
      .select('id')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelado) return;
        setPerfilCompleto(!!data);
        setChecandoPerfil(false);
      });

    return () => {
      cancelado = true;
    };
  }, [loading, session, role]);

  if (loading || checandoPerfil) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator color="#0F6E56" />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  if (role === 'empresa') {
    return <Redirect href={perfilCompleto ? '/(tabs-empresa)' : '/completar-empresa'} />;
  }

  if (role === 'prestador') {
    return <Redirect href={perfilCompleto ? '/(tabs-prestador)' : '/completar-prestador'} />;
  }

  return <Redirect href="/login" />;
}
