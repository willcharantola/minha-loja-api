import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';

/**
 * Cliente do banco usado pela API, conectado com o usuário `minhaloja_api` (DATABASE_URL).
 * O painel admin terá um cliente próprio com DATABASE_URL_ADMIN (Fase 7).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService<VariaveisAmbiente, true>) {
    super({
      adapter: new PrismaPg({ connectionString: config.get('DATABASE_URL', { infer: true }) }),
    });
  }

  async onModuleInit(): Promise<void> {
    // Não impede a API de subir se o banco estiver fora do ar; GET /api/saude mostra o estado.
    if (!(await this.bancoDisponivel())) {
      this.logger.warn('Não foi possível conectar ao banco. Verifique DATABASE_URL.');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async bancoDisponivel(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
