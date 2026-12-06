import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { EmailService } from '../email/email.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SenhaService } from './senha.service.js';
import { UsuariosRepositorio } from './usuarios.repositorio.js';

export const VALIDADE_CODIGO_MINUTOS = 15;
export const MAXIMO_TENTATIVAS = 5;
const AUDIENCIA_TOKEN = 'redefinir-senha';

export const MENSAGEM_SOLICITACAO =
  'Se o e-mail estiver cadastrado, você receberá um código para redefinir a senha.';
const MENSAGEM_CODIGO_INVALIDO = 'Código inválido ou expirado. Solicite um novo código.';
const MENSAGEM_EXCEDEU = 'Você excedeu o número de tentativas. Solicite um novo código.';
const MENSAGEM_TOKEN_INVALIDO = 'Sua solicitação expirou. Solicite um novo código.';

interface PayloadRedefinicao {
  sub: number;
  rec: number;
}

/**
 * Recuperação de senha com código de 6 dígitos:
 * 1. solicitar: gera o código (guarda só o hash), válido por 15 min, e "envia" por e-mail.
 * 2. verificar: até 5 tentativas por código; se acertar, devolve um token de redefinição.
 * 3. redefinir: troca a senha e marca o código como usado.
 */
@Injectable()
export class RecuperacaoSenhaService {
  private readonly logger = new Logger(RecuperacaoSenhaService.name);
  private readonly segredo: string;

  constructor(
    config: ConfigService<VariaveisAmbiente, true>,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly senhas: SenhaService,
    private readonly usuarios: UsuariosRepositorio,
    private readonly email: EmailService,
  ) {
    this.segredo = config.get('JWT_SECRET', { infer: true });
  }

  /** Sempre termina sem erro (a resposta não revela se o e-mail existe). */
  async solicitar(email: string): Promise<void> {
    const usuario = await this.usuarios.buscarPorEmail(email);
    if (!usuario) return;

    const codigo = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const agora = new Date();
    await this.prisma.$transaction([
      // Um código novo invalida os anteriores ainda pendentes.
      this.prisma.recuperacao_senha.updateMany({
        where: { id_usuario: usuario.id_usuario, usado_em: null, expira_em: { gt: agora } },
        data: { expira_em: agora },
      }),
      this.prisma.recuperacao_senha.create({
        data: {
          id_usuario: usuario.id_usuario,
          codigo_hash: this.hashCodigo(codigo),
          expira_em: new Date(agora.getTime() + VALIDADE_CODIGO_MINUTOS * 60 * 1000),
        },
      }),
    ]);

    try {
      await this.email.enviarCodigoRecuperacao({
        para: usuario.email,
        nome: usuario.nome,
        codigo,
        validadeMinutos: VALIDADE_CODIGO_MINUTOS,
      });
    } catch (erro) {
      this.logger.error(`Falha ao enviar código de recuperação: ${String(erro)}`);
    }
  }

  /** Confere o código. Se estiver certo, devolve o token para redefinir a senha. */
  async verificar(email: string, codigo: string): Promise<string> {
    const usuario = await this.usuarios.buscarPorEmail(email);
    if (!usuario) throw new BadRequestException(MENSAGEM_CODIGO_INVALIDO);

    const recuperacao = await this.prisma.recuperacao_senha.findFirst({
      where: { id_usuario: usuario.id_usuario, usado_em: null, expira_em: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });
    if (!recuperacao) throw new BadRequestException(MENSAGEM_CODIGO_INVALIDO);

    // Conta a tentativa antes de comparar, de forma atômica (evita burlar o limite em paralelo).
    const contada = await this.prisma.recuperacao_senha.updateMany({
      where: { id_recuperacao: recuperacao.id_recuperacao, tentativas: { lt: MAXIMO_TENTATIVAS } },
      data: { tentativas: { increment: 1 } },
    });
    if (contada.count === 0) throw new BadRequestException(MENSAGEM_EXCEDEU);

    if (!this.codigoConfere(codigo, recuperacao.codigo_hash)) {
      const restantes = MAXIMO_TENTATIVAS - (recuperacao.tentativas + 1);
      throw new BadRequestException(
        restantes > 0
          ? `Código incorreto. ${restantes === 1 ? 'Resta 1 tentativa' : `Restam ${restantes} tentativas`}.`
          : MENSAGEM_EXCEDEU,
      );
    }

    const payload: PayloadRedefinicao = { sub: usuario.id_usuario, rec: recuperacao.id_recuperacao };
    return this.jwt.signAsync(payload, {
      audience: AUDIENCIA_TOKEN,
      expiresIn: `${VALIDADE_CODIGO_MINUTOS}m`,
    });
  }

  async redefinir(token: string, novaSenha: string): Promise<void> {
    let payload: PayloadRedefinicao;
    try {
      payload = await this.jwt.verifyAsync<PayloadRedefinicao>(token, { audience: AUDIENCIA_TOKEN });
    } catch {
      throw new BadRequestException(MENSAGEM_TOKEN_INVALIDO);
    }

    const senhaHash = await this.senhas.gerarHash(novaSenha);
    await this.prisma.$transaction(async (tx) => {
      const marcada = await tx.recuperacao_senha.updateMany({
        where: {
          id_recuperacao: payload.rec,
          id_usuario: payload.sub,
          usado_em: null,
          expira_em: { gt: new Date() },
        },
        data: { usado_em: new Date() },
      });
      if (marcada.count === 0) throw new BadRequestException(MENSAGEM_TOKEN_INVALIDO);
      await tx.usuario.update({ where: { id_usuario: payload.sub }, data: { senha_hash: senhaHash } });
    });
  }

  /** HMAC com o segredo do servidor: com só o banco em mãos não dá para testar os 10⁶ códigos. */
  private hashCodigo(codigo: string): string {
    return createHmac('sha256', this.segredo).update(codigo).digest('hex');
  }

  private codigoConfere(codigo: string, hashGuardado: string): boolean {
    const a = Buffer.from(this.hashCodigo(codigo), 'hex');
    const b = Buffer.from(hashGuardado, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
