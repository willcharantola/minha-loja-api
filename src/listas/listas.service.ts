import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { FormaPagamentoDto, TipoNegocioDto } from './listas.dto.js';

/** Listas de apoio (somente leitura) do schema `sistema`. */
@Injectable()
export class ListasService {
  constructor(private readonly prisma: PrismaService) {}

  listarTiposNegocio(): Promise<TipoNegocioDto[]> {
    return this.prisma.tipo_negocio.findMany({
      select: { id_tipo_negocio: true, nome: true },
      orderBy: { nome: 'asc' },
    });
  }

  listarFormasPagamento(): Promise<FormaPagamentoDto[]> {
    return this.prisma.forma_pagamento.findMany({
      select: { id_forma_pagamento: true, nome: true },
      orderBy: { id_forma_pagamento: 'asc' },
    });
  }
}
