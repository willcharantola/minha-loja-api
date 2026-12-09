import { Module } from '@nestjs/common';
import { ArquivosModule } from '../uploads/arquivos.module.js';
import { NegocioController } from './negocio.controller.js';
import { NegocioService } from './negocio.service.js';

@Module({
  imports: [ArquivosModule],
  controllers: [NegocioController],
  providers: [NegocioService],
  exports: [NegocioService],
})
export class NegocioModule {}
