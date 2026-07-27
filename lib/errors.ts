// Erros do supabase-js (PostgrestError, AuthError) sempre têm `.message`,
// mas nem sempre chegam como instância de Error no bundle web/Hermes —
// checar `.message` diretamente é mais confiável que `instanceof Error`.
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return fallback;
}
