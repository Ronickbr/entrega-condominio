-- A associação de moradores deve ser atribuída por um administrador após conferência.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS morador_id uuid REFERENCES moradores(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_morador_id_key ON usuarios (morador_id) WHERE morador_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS sessoes (
  token_hash text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  senha_versao text NOT NULL,
  expira_em timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE sessoes ADD COLUMN IF NOT EXISTS senha_versao text;
CREATE INDEX IF NOT EXISTS sessoes_usuario_id_idx ON sessoes (usuario_id);
CREATE INDEX IF NOT EXISTS sessoes_expira_em_idx ON sessoes (expira_em);

CREATE TABLE IF NOT EXISTS limites_requisicoes (
  chave text PRIMARY KEY,
  tentativas integer NOT NULL,
  expira_em timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS limites_requisicoes_expira_em_idx ON limites_requisicoes (expira_em);
