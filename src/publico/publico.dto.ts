import { ApiProperty } from '@nestjs/swagger';
import { FormaPagamentoDto } from '../listas/listas.dto.js';
import { EntregaDto } from '../negocio/negocio.dto.js';

export class CategoriaPublicaDto {
  @ApiProperty({ example: 3 })
  id_categoria!: number;

  @ApiProperty({ example: 'Forminhas' })
  nome!: string;
}

export class ProdutoPublicoDto {
  @ApiProperty({ example: 10 })
  id_produto!: number;

  @ApiProperty({ example: 'Forminha 1' })
  nome!: string;

  @ApiProperty({ example: '18.90', description: 'Preço em reais.' })
  preco!: string;

  @ApiProperty({ type: String, nullable: true })
  descricao!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 3 })
  id_categoria!: number | null;

  @ApiProperty({ type: [String], description: 'URLs das imagens, a principal primeiro.' })
  imagens!: string[];
}

export class LojaPublicaDto {
  @ApiProperty({ example: 'Thethê Forminhas' })
  nome!: string;

  @ApiProperty({ example: 'thethe-forminhas' })
  slug!: string;

  @ApiProperty({ example: 'Confeitaria' })
  tipo_negocio!: string;

  @ApiProperty({ type: String, nullable: true, example: '#22C55E' })
  cor_base!: string | null;

  @ApiProperty({ type: String, nullable: true })
  url_logo!: string | null;

  @ApiProperty({ type: String, nullable: true })
  url_capa!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'https://www.instagram.com/thethe' })
  link_instagram!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'https://wa.me/5567992345567' })
  link_whatsapp!: string | null;

  @ApiProperty({
    type: [CategoriaPublicaDto],
    description: 'Só as categorias com produtos visíveis, na ordem definida pelo lojista.',
  })
  categorias!: CategoriaPublicaDto[];

  @ApiProperty({ type: [ProdutoPublicoDto], description: 'Só os produtos visíveis.' })
  produtos!: ProdutoPublicoDto[];

  @ApiProperty({ type: EntregaDto })
  entrega!: EntregaDto;

  @ApiProperty({ type: [FormaPagamentoDto] })
  formas_pagamento!: FormaPagamentoDto[];
}

export class PaginaPublicaDto {
  @ApiProperty({
    example: true,
    description: 'false quando a assinatura está inadimplente ou cancelada (a loja fica fora do ar).',
  })
  disponivel!: boolean;

  @ApiProperty({ type: LojaPublicaDto, nullable: true, description: 'null quando indisponível.' })
  loja!: LojaPublicaDto | null;
}
