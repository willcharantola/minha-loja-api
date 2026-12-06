import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { CHAVE_ROTA_PUBLICA } from './decorators.js';

/** Guard global: exige sessão válida, exceto nas rotas marcadas com @Publico(). */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(contexto: ExecutionContext) {
    const publica = this.reflector.getAllAndOverride<boolean>(CHAVE_ROTA_PUBLICA, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publica) return true;
    return super.canActivate(contexto);
  }

  handleRequest<T>(erro: unknown, usuario: T | false): T {
    if (erro || !usuario) {
      throw new UnauthorizedException('Sua sessão expirou. Entre novamente.');
    }
    return usuario;
  }
}
