-- =====================================================================
-- Minha Loja - Ajustes para o MVP
-- Executar DEPOIS do 02_permissoes_e_dados_iniciais.sql, com o usuário master.
-- Pode ser executado mais de uma vez sem efeito colateral.
-- =====================================================================

\set ON_ERROR_STOP on

BEGIN;

-- Foto de capa do negócio (aparece nas telas Home e Ajustes)
ALTER TABLE clientes.negocio ADD COLUMN IF NOT EXISTS url_capa varchar(500);

-- Formas de pagamento exibidas na tela de Ajustes
INSERT INTO sistema.forma_pagamento (nome) VALUES
  ('Cheque'), ('Escambo')
ON CONFLICT (nome) DO NOTHING;

COMMIT;
