import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { ContaModule } from '../conta/conta.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { JwtStrategy } from './jwt.strategy.js';
import { RecuperacaoSenhaService } from './recuperacao-senha.service.js';
import { SenhaService } from './senha.service.js';
import { AUDIENCIA_SESSAO, DURACAO_SESSAO_DIAS } from './sessao.js';
import { UsuariosRepositorio } from './usuarios.repositorio.js';

/**
 * Limite de tentativas: em memória (suficiente com uma instância da API; com várias instâncias no
 * ECS será preciso um armazenamento compartilhado). Pode ser desligado só fora de produção, com
 * LIMITE_TENTATIVAS_DESATIVADO=true (usado nos testes e2e).
 */
function limiteDesativado(): boolean {
  return process.env.LIMITE_TENTATIVAS_DESATIVADO === 'true' && process.env.NODE_ENV !== 'production';
}

@Module({
  imports: [
    PassportModule,
    ContaModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<VariaveisAmbiente, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { expiresIn: `${DURACAO_SESSAO_DIAS}d`, algorithm: 'HS256', audience: AUDIENCIA_SESSAO },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 10 }],
      skipIf: limiteDesativado,
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    RecuperacaoSenhaService,
    SenhaService,
    UsuariosRepositorio,
    JwtStrategy,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
