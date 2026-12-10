import { Module } from '@nestjs/common';
import { NegocioModule } from '../negocio/negocio.module.js';
import { ArquivosModule } from './arquivos.module.js';
import { UploadsController } from './uploads.controller.js';

@Module({ imports: [NegocioModule, ArquivosModule], controllers: [UploadsController] })
export class UploadsModule {}
