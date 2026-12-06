import { ApiProperty } from '@nestjs/swagger';

export class NegocioResumoDto {
  @ApiProperty({ example: 1 })
  id_negocio!: number;

  @ApiProperty({ example: 'Thethê Forminhas' })
  nome!: string;

  @ApiProperty({ example: 'thethe-forminhas' })
  slug!: string;
}

export class MeDto {
  @ApiProperty({ example: 1 })
  id_usuario!: number;

  @ApiProperty({ example: 'João Silva' })
  nome!: string;

  @ApiProperty({ example: 'joao@exemplo.com' })
  email!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  telefone!: string | null;

  @ApiProperty({ type: NegocioResumoDto, nullable: true })
  negocio!: NegocioResumoDto | null;
}
