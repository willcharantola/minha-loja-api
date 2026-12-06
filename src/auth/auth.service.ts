import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { detalheViolacaoUnica } from '../comum/erros-prisma.js';
import { escolherSlugLivre, gerarSlugBase } from '../negocio/slug.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CadastroDto, LoginDto } from './auth.dto.js';
import { SenhaService } from './senha.service.js';
import type { PayloadSessao } from './sessao.js';
import { UsuariosRepositorio } from './usuarios.repositorio.js';

const DIAS_TRIAL_PADRAO = 14;
const TENTATIVAS_SLUG = 5;
const MENSAGEM_LOGIN_INVALIDO = 'E-mail ou senha incorretos.';
const MENSAGEM_EMAIL_EM_USO = 'Este e-mail já está cadastrado. Tente entrar na sua conta.';

function erroEmailEmUso(): ConflictException {
  return new ConflictException({
    message: MENSAGEM_EMAIL_EM_USO,
    erros: [{ campo: 'email', mensagens: [MENSAGEM_EMAIL_EM_USO] }],
  });
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly senhas: SenhaService,
    private readonly usuarios: UsuariosRepositorio,
  ) {}

  /** Token da sessão (vai no cookie). */
  gerarTokenSessao(id_usuario: number): Promise<string> {
    const payload: PayloadSessao = { sub: id_usuario };
    return this.jwt.signAsync(payload);
  }

  /**
   * Cria, numa única transação: usuário, negócio (com slug único), entrega (não faz entrega)
   * e assinatura em trial no plano ativo mais barato. Devolve o id do usuário.
   */
  async cadastrar(dto: CadastroDto): Promise<number> {
    if (await this.usuarios.buscarPorEmail(dto.email)) throw erroEmailEmUso();

    const tipo = await this.prisma.tipo_negocio.findUnique({
      where: { id_tipo_negocio: dto.id_tipo_negocio },
      select: { id_tipo_negocio: true },
    });
    if (!tipo) {
      throw new BadRequestException({
        message: 'Verifique os dados informados.',
        erros: [{ campo: 'id_tipo_negocio', mensagens: ['Escolha um tipo de negócio da lista.'] }],
      });
    }

    const plano = await this.prisma.plano.findFirst({
      where: { ativo: true },
      orderBy: [{ preco_mensal: 'asc' }, { id_plano: 'asc' }],
      select: { id_plano: true },
    });
    if (!plano) throw new ServiceUnavailableException('O cadastro está temporariamente indisponível.');

    const fimTrial = new Date(Date.now() + (await this.diasTrial()) * 24 * 60 * 60 * 1000);
    const senhaHash = await this.senhas.gerarHash(dto.senha);
    const base = gerarSlugBase(dto.nome_empresa);

    for (let tentativa = 1; ; tentativa++) {
      const slug = await this.slugLivre(base);
      try {
        return await this.prisma.$transaction(async (tx) => {
          const usuario = await tx.usuario.create({
            data: { nome: dto.nome, email: dto.email, senha_hash: senhaHash },
            select: { id_usuario: true },
          });
          const negocio = await tx.negocio.create({
            data: {
              id_usuario: usuario.id_usuario,
              id_tipo_negocio: dto.id_tipo_negocio,
              nome: dto.nome_empresa,
              slug,
            },
            select: { id_negocio: true },
          });
          await tx.entrega.create({ data: { id_negocio: negocio.id_negocio, faz_entrega: false } });
          await tx.assinatura.create({
            data: {
              id_usuario: usuario.id_usuario,
              id_plano: plano.id_plano,
              status: 'trial',
              fim_trial: fimTrial,
            },
          });
          return usuario.id_usuario;
        });
      } catch (erro) {
        const detalhe = detalheViolacaoUnica(erro);
        if (detalhe?.includes('email')) throw erroEmailEmUso();
        // Outro cadastro pegou o mesmo slug ao mesmo tempo: tenta o próximo.
        if (detalhe?.includes('slug') && tentativa < TENTATIVAS_SLUG) continue;
        throw erro;
      }
    }
  }

  /** Confere e-mail e senha. Devolve o id do usuário. */
  async entrar(dto: LoginDto): Promise<number> {
    const usuario = await this.usuarios.buscarPorEmail(dto.email);
    // Quem só entra por login social não tem senha.
    if (!usuario?.senha_hash) {
      await this.senhas.conferirFalso(dto.senha);
      throw new UnauthorizedException(MENSAGEM_LOGIN_INVALIDO);
    }
    if (!(await this.senhas.conferir(usuario.senha_hash, dto.senha))) {
      throw new UnauthorizedException(MENSAGEM_LOGIN_INVALIDO);
    }
    return usuario.id_usuario;
  }

  private async slugLivre(base: string): Promise<string> {
    const existentes = await this.prisma.negocio.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    return escolherSlugLivre(
      base,
      existentes.map((n) => n.slug),
    );
  }

  private async diasTrial(): Promise<number> {
    const config = await this.prisma.configuracao.findUnique({
      where: { chave: 'dias_trial' },
      select: { valor: true },
    });
    const dias = Number(config?.valor);
    return Number.isInteger(dias) && dias >= 0 ? dias : DIAS_TRIAL_PADRAO;
  }
}
