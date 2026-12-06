import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface UsuarioCredenciais {
  id_usuario: number;
  nome: string;
  email: string;
  senha_hash: string | null;
}

/** Consultas de usuário por e-mail, sem diferenciar maiúsculas (usa o índice lower(email)). */
@Injectable()
export class UsuariosRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorEmail(email: string): Promise<UsuarioCredenciais | null> {
    const linhas = await this.prisma.$queryRaw<UsuarioCredenciais[]>`
      SELECT id_usuario, nome, email, senha_hash
      FROM clientes.usuario
      WHERE lower(email) = lower(${email})
      LIMIT 1`;
    return linhas[0] ?? null;
  }
}
