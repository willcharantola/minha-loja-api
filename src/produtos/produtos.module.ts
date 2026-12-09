import { Module } from '@nestjs/common';
import { CategoriasModule } from '../categorias/categorias.module.js';
import { NegocioModule } from '../negocio/negocio.module.js';
import { ArquivosModule } from '../uploads/arquivos.module.js';
import { ProdutosController } from './produtos.controller.js';
import { ProdutosService } from './produtos.service.js';

@Module({
  imports: [NegocioModule, CategoriasModule, ArquivosModule],
  controllers: [ProdutosController],
  providers: [ProdutosService],
})
export class ProdutosModule {}
