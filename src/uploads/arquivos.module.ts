import { Module } from '@nestjs/common';
import { ArquivosService } from './arquivos.service.js';

@Module({ providers: [ArquivosService], exports: [ArquivosService] })
export class ArquivosModule {}
