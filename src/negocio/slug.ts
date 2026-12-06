import { ehSlugReservado } from './slugs-reservados.js';

/** Tamanho máximo da coluna negocio.slug. */
export const TAMANHO_MAXIMO_SLUG = 50;
/** Tamanho da base, deixando espaço para o sufixo "-2", "-3"... */
const TAMANHO_BASE = 44;

/** Mesmo formato exigido pelo banco (CHECK em clientes.negocio.slug). */
export const FORMATO_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Thethê Forminhas & Cia" -> "thethe-forminhas-cia" */
export function gerarSlugBase(texto: string): string {
  const slug = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, TAMANHO_BASE)
    .replace(/-+$/, '');
  return slug || 'loja';
}

/**
 * Escolhe o primeiro slug livre: a base, ou base-2, base-3... Recebe os slugs já usados que
 * começam com a base. Slugs reservados nunca são escolhidos.
 */
export function escolherSlugLivre(base: string, usados: Iterable<string>): string {
  const ocupados = new Set(usados);
  if (!ocupados.has(base) && !ehSlugReservado(base)) return base;
  for (let n = 2; ; n++) {
    const sufixo = `-${n}`;
    const candidato = `${base.slice(0, TAMANHO_MAXIMO_SLUG - sufixo.length).replace(/-+$/, '')}${sufixo}`;
    if (!ocupados.has(candidato) && !ehSlugReservado(candidato)) return candidato;
  }
}
