import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthSession, AuthUser } from '@supabase/supabase-js';

import { supabase } from './supabase';

export type UserRole = 'empresa' | 'prestador';

type SignUpParams = {
  email: string;
  password: string;
  role: UserRole;
  nome: string;
};

type SignUpResult = {
  session: AuthSession | null;
  user: AuthUser | null;
};

type AuthContextValue = {
  session: AuthSession | null;
  user: AuthUser | null;
  role: UserRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: SignUpParams) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Papel fica em public.profiles (não em user_metadata) porque precisa ser
// confiável pra autorização no backend via RLS, e user_metadata é editável
// pelo próprio usuário via supabase.auth.updateUser.
async function fetchRole(userId: string): Promise<UserRole | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Erro ao buscar role do usuário:', error.message);
    return null;
  }

  return (data?.role as UserRole | undefined) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!isMounted) return;
      setSession(data.session);
      setRole(data.session ? await fetchRole(data.session.user.id) : null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!isMounted) return;
      setSession(newSession);
      setRole(newSession ? await fetchRole(newSession.user.id) : null);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  // role e nome vão em user_metadata pro trigger handle_new_user ler e
  // criar a linha correspondente em public.profiles. Se a confirmação de
  // e-mail estiver ativa no projeto, data.session vem null aqui — quem
  // chama precisa checar isso antes de gravar em empresas/prestadores,
  // já que a RLS dessas tabelas exige auth.uid() = id (sessão ativa).
  const signUp = async ({ email, password, role, nome }: SignUpParams) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { role, nome } },
    });
    if (error) throw error;
    return { session: data.session, user: data.user };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        role,
        loading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth precisa ser usado dentro de um AuthProvider');
  }
  return context;
}
