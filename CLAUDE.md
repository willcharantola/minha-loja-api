# minha-loja-api — instruções para o Claude Code

Visão geral, regras de negócio e convenções: `../CLAUDE.md` (pasta comum). Este arquivo cobre só a API.

## Comandos

- `npm run start:dev` (porta 3001) · `npm run build` · `npm run lint` · `npm run format`
- `npm run test` (unitários, Vitest) · `npm run test:e2e` (precisa de banco em `DATABASE_URL`)
- `npm run db:init` (executa `database/*.sql` com o psql) · `npm run db:init -- --a-partir-de=NN`
- `npm run prisma:pull` (introspecção + ajuste + generate) · `npm run prisma:generate`

## Particularidades

- **NestJS 12 em ESM** (`"type": "module"`): imports relativos terminam em `.js`
  (ex.: `import { X } from './x.js'`).
- **Testes com Vitest** (padrão do NestJS 12), API compatível com Jest (`describe`, `it`, `vi.fn()`).
- **Prisma 7** com `prisma.config.ts` e driver adapter (`@prisma/adapter-pg`). O client é gerado em
  `src/generated/prisma` (fora do Git) e importado de `../generated/prisma/client.js`.
- **Nunca edite os modelos do `prisma/schema.prisma` à mão.** Mude o banco com um novo
  `database/NN_*.sql` e rode `npm run prisma:pull`. Não use `prisma migrate`.
- O `scripts/ajustar-schema-prisma.ts` remove o índice parcial `uq_imagem_principal` do schema do
  Prisma (senão produto → imagens vira 1:1). A regra continua garantida pelo banco.
- Campos e tabelas seguem os nomes do banco em snake_case (`id_tipo_negocio`, `url_capa`); as respostas
  da API usam esses mesmos nomes.
- Dinheiro (`Decimal` do Prisma) trafega como **string** (`"18.90"`), nunca `number`.
- Erros: lance `HttpException` com mensagem em português; o `FiltroExcecoes` padroniza o formato.
  Mensagens de validação ficam nos decorators dos DTOs, em português.
- Arquivos: injete `StorageService` (abstrato). Chaves no formato `negocios/<id_negocio>/<pasta>/<arquivo>`.
  Regras de posse em `ArquivosService` (`src/uploads/`): `validarUrl` antes de gravar uma URL de imagem e
  `removerPorUrl` ao trocar/apagar.
- **Todo recurso do usuário passa pelo negócio dele:** obtenha `id_negocio` com
  `NegocioService.idDoUsuario()` e filtre por ele (`findFirst({ where: { id, id_negocio } })`); recurso de
  outro negócio responde 404. IDs da URL usam `IdPipe` (`src/comum/id.pipe.ts`).
- Erro de um campo específico: `erroDeCampo(campo, mensagem)` / `conflitoDeCampo` (`src/comum/erros.ts`).
- Campos opcionais que podem ser limpos: `@apararOuNulo()` + `@IsOptional()`. Campos opcionais que **não**
  podem ser null no PATCH: `ValidateIf(o => o.campo !== undefined)` (`IsOptional` deixaria passar null).
- O usuário `minhaloja_api` só **lê** o schema `sistema` e não enxerga `sistema.administrador`.
  O painel admin (Fase 7) usará outro client com `DATABASE_URL_ADMIN`.
- **Autenticação:** o `JwtAuthGuard` é global (APP_GUARD); toda rota exige sessão, exceto as marcadas
  com `@Publico()`. Pegue o usuário com `@UsuarioAtual()` (`{ id_usuario }`). O JWT fica no cookie
  httpOnly `sessao` (`aud: 'sessao'`); o token de redefinição de senha usa `aud: 'redefinir-senha'` e
  não serve como sessão. Constantes em `src/auth/sessao.ts`.
- Limite de tentativas (`ThrottlerGuard`) só no `AuthController`, em memória (com várias instâncias
  no ECS, trocar por um storage compartilhado).
- Slugs reservados: `src/negocio/slugs-reservados.ts` (lista única; o front só mostra o erro).
- E-mails: injete `EmailService` (abstrato); hoje é o `ConsoleEmailService`, que só registra no log.
- Testes e2e rodam no banco de `DATABASE_URL` (hoje o RDS) com e-mails `e2e-<timestamp>-...` e apagam
  o que criaram no fim.
- `scripts/*.ts` rodam direto no Node (type stripping), sem compilação: não use sintaxe exclusiva de
  TypeScript que gere código (enums, parameter properties) nesses arquivos.
- Rota pública (`src/publico/`): `@Publico()`, só dados que o cliente final pode ver. Ao mudar o que ela
  devolve, regenere os tipos do front.
