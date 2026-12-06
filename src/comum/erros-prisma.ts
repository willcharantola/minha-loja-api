/**
 * Se o erro for uma violação de unicidade (Prisma P2002 / Postgres 23505), devolve um texto com
 * os detalhes (nome da restrição/campos) para identificar qual regra falhou; senão, null.
 * O formato de `meta` varia com o driver adapter, por isso olhamos o erro serializado.
 */
export function detalheViolacaoUnica(erro: unknown): string | null {
  if (typeof erro !== 'object' || erro === null) return null;
  const { code } = erro as { code?: unknown };
  const texto = `${JSON.stringify(erro)} ${erro instanceof Error ? erro.message : ''}`;
  if (code === 'P2002' || texto.includes('23505')) return texto;
  return null;
}
