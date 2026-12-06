-- =====================================================================
-- Minha Loja - Usuários do banco, permissões e dados iniciais
-- Executar DEPOIS do 01_schema.sql, com o usuário master, passando as senhas:
--   psql "host=SEU_ENDPOINT port=5432 dbname=minhaloja user=minhaloja_master sslmode=require" \
--        -v senha_api='SENHA_FORTE_1' -v senha_admin='SENHA_FORTE_2' \
--        -f 02_permissoes_e_dados_iniciais.sql
-- =====================================================================

\set ON_ERROR_STOP on

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Usuários do banco
--    minhaloja_api   -> usado pela API NestJS (área dos clientes)
--    minhaloja_admin -> usado pelo painel administrativo
-- ---------------------------------------------------------------------
CREATE ROLE minhaloja_api   LOGIN PASSWORD :'senha_api';
CREATE ROLE minhaloja_admin LOGIN PASSWORD :'senha_admin';

-- Ninguém além dos usuários autorizados acessa o banco ou os schemas
REVOKE ALL ON DATABASE minhaloja FROM PUBLIC;
REVOKE ALL ON SCHEMA sistema, clientes FROM PUBLIC;
GRANT CONNECT ON DATABASE minhaloja TO minhaloja_api, minhaloja_admin;
GRANT USAGE ON SCHEMA sistema, clientes TO minhaloja_api, minhaloja_admin;

-- ---------------------------------------------------------------------
-- 2. Permissões da API (clientes)
--    - schema clientes: leitura e escrita
--    - schema sistema: somente leitura (planos, tipos, formas de pagamento...)
--    - tabela de administradores: sem acesso
-- ---------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA clientes TO minhaloja_api;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA clientes TO minhaloja_api;
GRANT SELECT ON sistema.plano, sistema.tipo_negocio, sistema.forma_pagamento, sistema.configuracao
  TO minhaloja_api;

-- ---------------------------------------------------------------------
-- 3. Permissões do painel administrativo
--    - leitura e escrita nos dois schemas
-- ---------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA sistema, clientes TO minhaloja_admin;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA sistema, clientes TO minhaloja_admin;

-- Tabelas criadas no futuro pelo usuário master recebem as mesmas permissões
ALTER DEFAULT PRIVILEGES IN SCHEMA clientes
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO minhaloja_api, minhaloja_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA clientes
  GRANT USAGE, SELECT ON SEQUENCES TO minhaloja_api, minhaloja_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA sistema
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO minhaloja_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA sistema
  GRANT USAGE, SELECT ON SEQUENCES TO minhaloja_admin;

-- ---------------------------------------------------------------------
-- 4. Dados iniciais (ajuste à vontade)
-- ---------------------------------------------------------------------
INSERT INTO sistema.forma_pagamento (nome) VALUES
  ('Pix'), ('Crédito'), ('Débito'), ('Dinheiro'), ('Boleto');

INSERT INTO sistema.tipo_negocio (nome) VALUES
  ('Alimentação'), ('Confeitaria'), ('Moda e acessórios'), ('Beleza e estética'),
  ('Artesanato'), ('Festas e eventos'), ('Serviços'), ('Outros');

INSERT INTO sistema.plano (nome, preco_mensal, limite_produtos) VALUES
  ('Básico', 19.90, 30),
  ('Pro',    39.90, NULL);

INSERT INTO sistema.configuracao (chave, valor) VALUES
  ('nome_plataforma', 'Minha Loja'),
  ('email_suporte',   'suporte@minhaloja.com'),
  ('dias_trial',      '14');

COMMIT;