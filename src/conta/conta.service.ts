import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { MeDto } from './conta.dto.js';

@Injectable()
export class ContaService {
  constructor(private readonly prisma: PrismaService) {}

  async obter(id_usuario: number): Promise<MeDto> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id_usuario },
      select: {
        id_usuario: true,
        nome: true,
        email: true,
        telefone: true,
        negocio: { select: { id_negocio: true, nome: true, slug: true } },
      },
    });
    if (!usuario) throw new UnauthorizedException('Sua sessão expirou. Entre novamente.');
    return usuario;
  }
}
