import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { validarVariaveisAmbiente } from './config/variaveis-ambiente.js';
import { ContaModule } from './conta/conta.module.js';
import { EmailModule } from './email/email.module.js';
import { ListasModule } from './listas/listas.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaudeController } from './saude/saude.controller.js';
import { StorageModule } from './storage/storage.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validarVariaveisAmbiente }),
    PrismaModule,
    StorageModule,
    EmailModule,
    AuthModule,
    ContaModule,
    ListasModule,
  ],
  controllers: [SaudeController],
})
export class AppModule {}
