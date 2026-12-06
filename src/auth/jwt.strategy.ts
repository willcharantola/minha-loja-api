import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AUDIENCIA_SESSAO,
  NOME_COOKIE_SESSAO,
  type PayloadSessao,
  type UsuarioAutenticado,
} from './sessao.js';

function extrairDoCookie(req: Request): string | null {
  const cookies = req.cookies as Record<string, string> | undefined;
  return cookies?.[NOME_COOKIE_SESSAO] ?? null;
}

/** Lê o JWT do cookie de sessão e confirma que o usuário ainda existe. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService<VariaveisAmbiente, true>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([extrairDoCookie]),
      secretOrKey: config.get('JWT_SECRET', { infer: true }),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      audience: AUDIENCIA_SESSAO,
    });
  }

  async validate(payload: PayloadSessao): Promise<UsuarioAutenticado> {
    if (!Number.isInteger(payload.sub)) throw new UnauthorizedException();
    const usuario = await this.prisma.usuario.findUnique({
      where: { id_usuario: payload.sub },
      select: { id_usuario: true },
    });
    if (!usuario) throw new UnauthorizedException();
    return { id_usuario: usuario.id_usuario };
  }
}
