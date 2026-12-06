import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Publico } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

export class SaudeDto {
  @ApiProperty({ example: 'ok' })
  status!: 'ok';

  @ApiProperty({ enum: ['ok', 'indisponivel'] })
  banco!: 'ok' | 'indisponivel';
}

@ApiTags('Saúde')
@Publico()
@Controller('saude')
export class SaudeController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ type: SaudeDto, description: 'A API está no ar; informa também se o banco responde.' })
  async verificar(): Promise<SaudeDto> {
    const banco = (await this.prisma.bancoDisponivel()) ? 'ok' : 'indisponivel';
    return { status: 'ok', banco };
  }
}
