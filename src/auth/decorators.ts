import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioAutenticado } from './sessao.js';

export const CHAVE_ROTA_PUBLICA = 'rotaPublica';

/**
 * Todas as rotas exigem sessão por padrão (guard global). Use @Publico() nas que não exigem.
 */
export const Publico = () => SetMetadata(CHAVE_ROTA_PUBLICA, true);

/** Injeta o usuário da sessão no parâmetro do handler. */
export const UsuarioAtual = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): UsuarioAutenticado =>
    contexto.switchToHttp().getRequest<Request & { user: UsuarioAutenticado }>().user,
);
