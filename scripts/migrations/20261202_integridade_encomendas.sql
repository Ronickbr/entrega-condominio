-- Execute apenas após validar em uma branch e revisar a janela de implantação.
-- Índices compostos permitem que as FKs garantam a hierarquia da encomenda.
CREATE UNIQUE INDEX IF NOT EXISTS uq_blocos_id_condominio ON blocos (id, condominio_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_apartamentos_id_bloco ON apartamentos (id, bloco_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_moradores_id_apartamento ON moradores (id, apartamento_id);

ALTER TABLE encomendas ADD CONSTRAINT fk_encomenda_bloco_condominio
  FOREIGN KEY (bloco_id, condominio_id) REFERENCES blocos (id, condominio_id) NOT VALID;
ALTER TABLE encomendas ADD CONSTRAINT fk_encomenda_apartamento_bloco
  FOREIGN KEY (apartamento_id, bloco_id) REFERENCES apartamentos (id, bloco_id) NOT VALID;
ALTER TABLE encomendas ADD CONSTRAINT fk_encomenda_morador_apartamento
  FOREIGN KEY (morador_id, apartamento_id) REFERENCES moradores (id, apartamento_id) NOT VALID;
ALTER TABLE encomendas ADD CONSTRAINT ck_encomenda_volumes_positivos
  CHECK (quantidade_volumes > 0) NOT VALID;

ALTER TABLE encomendas VALIDATE CONSTRAINT fk_encomenda_bloco_condominio;
ALTER TABLE encomendas VALIDATE CONSTRAINT fk_encomenda_apartamento_bloco;
ALTER TABLE encomendas VALIDATE CONSTRAINT fk_encomenda_morador_apartamento;
ALTER TABLE encomendas VALIDATE CONSTRAINT ck_encomenda_volumes_positivos;
