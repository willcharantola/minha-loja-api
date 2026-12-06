import type { CookieOptions } from 'express';

/**
 * Nome do cookie da sessão do usuário. O front (proxy.ts) usa o MESMO nome para a checagem
 * otimista das rotas /app/*: se mudar aqui, mude lá também.
 */
export const NOME_COOKIE_SESSAO = 'sessao';

/** Finalidade (claim "aud") do JWT de sessão: impede usar outros tokens (ex.: de redefinição de senha) como sessão. */
export const AUDIENCIA_SESSAO = 'sessao';

export const DURACAO_SESSAO_DIAS = 7;
const DURACAO_SESSAO_MS = DURACAO_SESSAO_DIAS * 24 * 60 * 60 * 1000;

/** Conteúdo do JWT da sessão. */
export interface PayloadSessao {
  sub: number;
}

/** Usuário autenticado, disponível em `request.user` e no decorator @UsuarioAtual(). */
export interface UsuarioAutenticado {
  id_usuario: number;
}

/**
 * Cookie httpOnly + Secure + SameSite=Lax. Navegadores aceitam cookie Secure em http://localhost.
 * Em produção, COOKIE_DOMAIN (ex.: ".minhaloja.com") faz o cookie valer para o front e a API.
 */
export function opcoesCookieSessao(dominio: string | undefined): CookieOptions {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    domain: dominio || undefined,
    maxAge: DURACAO_SESSAO_MS,
  };
}

/** Mesmas opções, sem maxAge, para apagar o cookie no logout. */
export function opcoesLimparCookieSessao(dominio: string | undefined): CookieOptions {
  const opcoes = opcoesCookieSessao(dominio);
  delete opcoes.maxAge;
  return opcoes;
}
