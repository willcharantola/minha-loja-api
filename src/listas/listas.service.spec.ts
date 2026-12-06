import type { PrismaService } from '../prisma/prisma.service.js';
import { ListasService } from './listas.service.js';

describe('ListasService', () => {
  it('lista tipos de negócio em ordem alfabética', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id_tipo_negocio: 1, nome: 'Alimentação' }]);
    const prisma = { tipo_negocio: { findMany } } as unknown as PrismaService;

    const resultado = await new ListasService(prisma).listarTiposNegocio();

    expect(resultado).toEqual([{ id_tipo_negocio: 1, nome: 'Alimentação' }]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy: { nome: 'asc' } }));
  });
});
