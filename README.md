# minha-loja-api

API do **Minha Loja** (nome provisório), em NestJS + TypeScript + Prisma + PostgreSQL.

## Requisitos

- Node.js 22.18 ou mais novo (testado com Node 24)
- Um PostgreSQL acessível (Amazon RDS ou local) com um banco chamado `minhaloja`
- Cliente `psql` (vem com o PostgreSQL; no Windows o `db:init` o encontra em
  `C:\Program Files\PostgreSQL\<versão>\bin` automaticamente)

## Primeiros passos

```bash
npm install                 # instala as dependências e gera o client do Prisma
cp .env.example .env        # e preencha (veja os comentários no arquivo)
npm run db:init             # cria schemas, tabelas, usuários e dados iniciais
npm run start:dev           # http://localhost:3001/api  ·  Swagger em /api/docs
```

## Banco de dados

Os arquivos em `database/` são a **fonte da verdade**:

| Arquivo | Conteúdo |
|---|---|
| `01_schema.sql` | Schemas `sistema` e `clientes`, tabelas, índices e gatilhos (não editar) |
| `02_permissoes_e_dados_iniciais.sql` | Usuários `minhaloja_api` e `minhaloja_admin`, permissões e dados iniciais |
| `03_ajustes_mvp.sql` | `negocio.url_capa` e formas de pagamento Cheque e Escambo |

Para mudar o banco, **crie um novo arquivo numerado** (`04_...sql`), aplique-o (pelo `db:init` ou pelo
pgAdmin) e rode `npm run prisma:pull` para atualizar o `prisma/schema.prisma`.

- `npm run db:init` executa todos os arquivos, em ordem, com o usuário master (`DATABASE_URL_MASTER`).
  Ele é feito para um banco **vazio**: o `01` e o `02` não podem ser executados duas vezes.
- `npm run db:init -- --a-partir-de=04` executa só do arquivo `04` em diante (útil para aplicar um
  ajuste novo em um banco que já existe).
- `npm run prisma:pull` faz a introspecção do banco, aplica a correção de
  `scripts/ajustar-schema-prisma.ts` e gera o client.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run start:dev` | API em modo desenvolvimento (porta 3001) |
| `npm run build` / `npm run start:prod` | Compila para `dist/` / executa a versão compilada |
| `npm run test` | Testes unitários (Vitest) |
| `npm run test:e2e` | Testes e2e: sobem a API e usam o banco de `DATABASE_URL` |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run db:init` | Cria o banco a partir de `database/` |
| `npm run prisma:pull` | Reintrospecta o banco e gera o client do Prisma |
| `npm run prisma:generate` | Só gera o client do Prisma |

## Estrutura

```
src/
├── main.ts / configurar-app.ts   # bootstrap; prefixo /api, CORS, validação, Swagger
├── config/                        # validação das variáveis de ambiente
├── comum/                         # filtro de erros { statusCode, message, erros? } e ValidationPipe
├── prisma/                        # PrismaService (usuário minhaloja_api)
├── storage/                       # StorageService: driver local (uploads/) e S3
├── listas/                        # GET /tipos-negocio, GET /formas-pagamento
├── saude/                         # GET /saude
└── generated/prisma/              # client do Prisma (gerado, fora do Git)
```
