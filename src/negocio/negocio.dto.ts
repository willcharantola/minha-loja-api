import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { aparar, apararOuNulo, FORMATO_DINHEIRO } from '../comum/transformacoes.js';
import { FORMATO_LINK_INSTAGRAM, FORMATO_LINK_WHATSAPP } from './links.js';
import { FORMATO_SLUG, TAMANHO_MAXIMO_SLUG } from './slug.js';

export const TAMANHO_MINIMO_SLUG = 3;
const FORMATO_HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Aparar e passar para minúsculas (o slug só aceita a-z, 0-9 e hífen). */
const normalizarSlug = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

/** Campo que pode ser omitido, mas não pode ser null (ex.: nome). */
const presenteSeInformado = (campo: string) =>
  ValidateIf((o: Record<string, unknown>) => o[campo] !== undefined);

// ---------------------------------------------------------------- respostas

export class EntregaDto {
  @ApiProperty({ example: true })
  faz_entrega!: boolean;

  @ApiProperty({ type: String, nullable: true, example: '5.00', description: 'Taxa de entrega em reais.' })
  valor!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '13:00' })
  horario_inicio!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '21:00' })
  horario_fim!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Rua das Marias, 123' })
  endereco!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Retirada no local também.' })
  observacoes!: string | null;
}

export class NegocioDto {
  @ApiProperty({ example: 1 })
  id_negocio!: number;

  @ApiProperty({ example: 2 })
  id_tipo_negocio!: number;

  @ApiProperty({ example: 'Thethê Forminhas' })
  nome!: string;

  @ApiProperty({ example: 'thethe-forminhas' })
  slug!: string;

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

  @ApiProperty({ type: EntregaDto })
  entrega!: EntregaDto;

  @ApiProperty({ type: [Number], example: [1, 2], description: 'IDs das formas de pagamento aceitas.' })
  formas_pagamento!: number[];
}

export class SlugDisponivelDto {
  @ApiProperty({ example: 'thethe-forminhas', description: 'Slug normalizado (minúsculas, sem espaços).' })
  slug!: string;

  @ApiProperty({ example: true })
  disponivel!: boolean;

  @ApiProperty({ type: String, nullable: true, example: null, description: 'Motivo, se indisponível.' })
  mensagem!: string | null;
}

export class FormasPagamentoNegocioDto {
  @ApiProperty({ type: [Number], example: [1, 2, 3] })
  ids!: number[];
}

// ---------------------------------------------------------------- entradas

export class AtualizarNegocioDto {
  @ApiPropertyOptional({ example: 'Thethê Forminhas' })
  @aparar()
  @presenteSeInformado('nome')
  @IsString({ message: 'Informe o nome da loja.' })
  @Length(2, 100, { message: 'O nome deve ter entre 2 e 100 caracteres.' })
  nome?: string;

  @ApiPropertyOptional({ example: 'thethe-forminhas' })
  @normalizarSlug()
  @presenteSeInformado('slug')
  @IsString({ message: 'Informe o link da loja.' })
  @Length(TAMANHO_MINIMO_SLUG, TAMANHO_MAXIMO_SLUG, {
    message: `O link deve ter entre ${TAMANHO_MINIMO_SLUG} e ${TAMANHO_MAXIMO_SLUG} caracteres.`,
  })
  @Matches(FORMATO_SLUG, {
    message: 'Use só letras minúsculas, números e hífen (sem hífen no começo ou no fim).',
  })
  slug?: string;

  @ApiPropertyOptional({ example: 2 })
  @presenteSeInformado('id_tipo_negocio')
  @IsInt({ message: 'Escolha o tipo de negócio.' })
  id_tipo_negocio?: number;

  @ApiPropertyOptional({ type: String, nullable: true, example: '#22C55E' })
  @apararOuNulo()
  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'Cor inválida. Use o formato #RRGGBB.' })
  cor_base?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'URL devolvida por POST /uploads/url.' })
  @apararOuNulo()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  url_logo?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'URL devolvida por POST /uploads/url.' })
  @apararOuNulo()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  url_capa?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'https://www.instagram.com/thethe' })
  @apararOuNulo()
  @IsOptional()
  @Matches(FORMATO_LINK_INSTAGRAM, { message: 'Informe um usuário do Instagram válido.' })
  link_instagram?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'https://wa.me/5567992345567' })
  @apararOuNulo()
  @IsOptional()
  @Matches(FORMATO_LINK_WHATSAPP, { message: 'Informe o WhatsApp com DDD, ex.: 67 99234-5567.' })
  link_whatsapp?: string | null;
}

export class SalvarEntregaDto {
  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Informe se faz entrega.' })
  faz_entrega!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, example: '5.00' })
  @apararOuNulo()
  @IsOptional()
  @Matches(FORMATO_DINHEIRO, { message: 'Informe um valor válido, ex.: 5.00.' })
  valor?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '13:00' })
  @apararOuNulo()
  @IsOptional()
  @Matches(FORMATO_HORARIO, { message: 'Horário inválido. Use HH:MM.' })
  horario_inicio?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '21:00' })
  @apararOuNulo()
  @IsOptional()
  @Matches(FORMATO_HORARIO, { message: 'Horário inválido. Use HH:MM.' })
  horario_fim?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Rua das Marias, 123' })
  @apararOuNulo()
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'O endereço pode ter no máximo 255 caracteres.' })
  endereco?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @apararOuNulo()
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'As observações podem ter no máximo 255 caracteres.' })
  observacoes?: string | null;
}

export class SalvarFormasPagamentoDto {
  @ApiProperty({ type: [Number], example: [1, 2, 3] })
  @IsArray({ message: 'Informe a lista de formas de pagamento.' })
  @ArrayMaxSize(50)
  @Type(() => Number)
  @IsInt({ each: true, message: 'Forma de pagamento inválida.' })
  ids!: number[];
}

export class ConsultaSlugDto {
  @ApiProperty({ example: 'thethe-forminhas' })
  @IsString({ message: 'Informe o link.' })
  @MaxLength(100)
  slug!: string;
}
