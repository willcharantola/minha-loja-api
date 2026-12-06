import { ApiProperty } from '@nestjs/swagger';

export class TipoNegocioDto {
  @ApiProperty({ example: 2 })
  id_tipo_negocio!: number;

  @ApiProperty({ example: 'Confeitaria' })
  nome!: string;
}

export class FormaPagamentoDto {
  @ApiProperty({ example: 1 })
  id_forma_pagamento!: number;

  @ApiProperty({ example: 'Pix' })
  nome!: string;
}
