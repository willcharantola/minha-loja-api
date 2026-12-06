/**
 * Slugs que NÃO podem ser usados como link de loja, porque coincidem com rotas do front ou da
 * plataforma. Lista única: só a API valida; o front apenas mostra a mensagem devolvida.
 */
export const SLUGS_RESERVADOS: ReadonlySet<string> = new Set([
  'app',
  'admin',
  'api',
  'entrar',
  'cadastro',
  'recuperar-senha',
  'ajustes',
  'perfil',
  'termos',
  'privacidade',
  'ajuda',
  'suporte',
  'minhaloja',
  'www',
  'static',
  '_next',
]);

export function ehSlugReservado(slug: string): boolean {
  return SLUGS_RESERVADOS.has(slug.toLowerCase());
}
