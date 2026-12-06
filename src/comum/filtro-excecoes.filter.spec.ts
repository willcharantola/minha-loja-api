import { ArgumentsHost, BadRequestException, NotFoundException } from '@nestjs/common';
import { FiltroExcecoes, RespostaErro } from './filtro-excecoes.filter.js';

function executar(excecao: unknown): RespostaErro {
  let corpo: RespostaErro | undefined;
  const resposta = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn((c: RespostaErro) => {
      corpo = c;
    }),
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => resposta }),
  } as unknown as ArgumentsHost;
  new FiltroExcecoes().catch(excecao, host);
  expect(resposta.status).toHaveBeenCalledWith(corpo?.statusCode);
  return corpo as RespostaErro;
}

describe('FiltroExcecoes', () => {
  it('mantém mensagens em português lançadas pela aplicação', () => {
    expect(executar(new NotFoundException('Produto não encontrado.'))).toEqual({
      statusCode: 404,
      message: 'Produto não encontrado.',
    });
  });

  it('troca mensagens padrão do Nest (em inglês) pela mensagem em português', () => {
    expect(executar(new NotFoundException()).message).toBe('Não encontrado.');
    expect(executar(new NotFoundException('Cannot GET /api/xyz')).message).toBe('Não encontrado.');
  });

  it('repassa a lista de erros de validação', () => {
    const erros = [{ campo: 'email', mensagens: ['Informe um e-mail válido.'] }];
    expect(executar(new BadRequestException({ message: 'Verifique os dados informados.', erros }))).toEqual({
      statusCode: 400,
      message: 'Verifique os dados informados.',
      erros,
    });
  });

  it('converte violação de unicidade do Prisma em 409', () => {
    expect(executar({ code: 'P2002', message: 'Unique constraint failed' }).statusCode).toBe(409);
  });

  it('esconde detalhes de erros inesperados', () => {
    const corpo = executar(new Error('senha do banco vazou aqui'));
    expect(corpo.statusCode).toBe(500);
    expect(corpo.message).not.toContain('senha');
  });
});
