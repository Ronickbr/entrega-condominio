import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  boolean,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const encomendaStatusEnum = pgEnum('encomenda_status', [
  'RECEBIDA',
  'NOTIFICADA',
  'RETIRADA',
  'DEVOLVIDA',
  'EXTRAVIADA',
]);

export const notificacaoTipoEnum = pgEnum('notificacao_tipo', [
  'PUSH',
  'EMAIL',
  'SMS',
  'WHATSAPP',
]);

export const notificacaoStatusEnum = pgEnum('notificacao_status', [
  'ENVIADA',
  'FALHOU',
  'LIDA',
  'PENDENTE',
]);

export const usuarioPapelEnum = pgEnum('usuario_papel', [
  'PORTARIA',
  'SINDICO',
  'ADMIN',
  'MORADOR',
]);

// Tables
export const condominios = pgTable('condominios', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: varchar('nome', { length: 255 }).notNull(),
  endereco: text('endereco'),
  cnpj: varchar('cnpj', { length: 18 }),
  telefone: varchar('telefone', { length: 20 }),
  emailContato: varchar('email_contato', { length: 255 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const blocos = pgTable('blocos', {
  id: uuid('id').primaryKey().defaultRandom(),
  condominioId: uuid('condominio_id').notNull().references(() => condominios.id, { onDelete: 'cascade' }),
  identificador: varchar('identificador', { length: 50 }).notNull(),
  descricao: text('descricao'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  uniqueCondominioIdentificador: uniqueIndex('unique_condominio_identificador').on(table.condominioId, table.identificador),
}));

export const apartamentos = pgTable('apartamentos', {
  id: uuid('id').primaryKey().defaultRandom(),
  blocoId: uuid('bloco_id').notNull().references(() => blocos.id, { onDelete: 'cascade' }),
  numero: varchar('numero', { length: 20 }).notNull(),
  andar: integer('andar'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  uniqueBlocoNumero: uniqueIndex('unique_bloco_numero').on(table.blocoId, table.numero),
}));

export const moradores = pgTable('moradores', {
  id: uuid('id').primaryKey().defaultRandom(),
  apartamentoId: uuid('apartamento_id').notNull().references(() => apartamentos.id, { onDelete: 'cascade' }),
  nomeCompleto: varchar('nome_completo', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }),
  telefone: varchar('telefone', { length: 20 }),
  pushToken: varchar('push_token', { length: 500 }),
  preferenciaNotificacao: varchar('preferencia_notificacao', { length: 20 }).default('PUSH'),
  ativo: boolean('ativo').default(true),
  dataMudanca: timestamp('data_mudanca', { withTimezone: true }),
  observacoes: text('observacoes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  idxApartamento: index('idx_moradores_apartamento').on(table.apartamentoId),
  idxAtivo: index('idx_moradores_ativo').on(table.ativo),
}));

export const encomendas = pgTable('encomendas', {
  id: uuid('id').primaryKey().defaultRandom(),
  codigoRastreamento: varchar('codigo_rastreamento', { length: 255 }),
  condominioId: uuid('condominio_id').notNull().references(() => condominios.id, { onDelete: 'cascade' }),
  blocoId: uuid('bloco_id').notNull().references(() => blocos.id, { onDelete: 'cascade' }),
  apartamentoId: uuid('apartamento_id').notNull().references(() => apartamentos.id, { onDelete: 'cascade' }),
  moradorId: uuid('morador_id').references(() => moradores.id, { onDelete: 'set null' }),
  quantidadeVolumes: integer('quantidade_volumes').notNull().default(1),
  status: encomendaStatusEnum('status').notNull().default('RECEBIDA'),
  dadosEtiqueta: jsonb('dados_etiqueta'),
  recebidoPor: uuid('recebido_por'),
  recebidoEm: timestamp('recebido_em', { withTimezone: true }).defaultNow(),
  notificadoEm: timestamp('notificado_em', { withTimezone: true }),
  retiradoPor: uuid('retirado_por'),
  retiradoEm: timestamp('retirado_em', { withTimezone: true }),
  assinaturaDigital: text('assinatura_digital'),
  observacoes: text('observacoes'),
  codigoRecebimento: varchar('codigo_recebimento', { length: 50 }), // Código de recebimento enviado pela transportadora ao destinatário
  codigoRecebimentoRecebidoEm: timestamp('codigo_recebimento_recebido_em', { withTimezone: true }), // Quando o código foi informado/recebido
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  idxCondominio: index('idx_encomendas_condominio').on(table.condominioId),
  idxStatus: index('idx_encomendas_status').on(table.status),
  idxMorador: index('idx_encomendas_morador').on(table.moradorId),
  idxApartamento: index('idx_encomendas_apartamento').on(table.apartamentoId),
  idxRecebidoEm: index('idx_encomendas_recebido_em').on(table.recebidoEm),
  idxCodigoRastreamento: index('idx_encomendas_codigo_rastreamento').on(table.codigoRastreamento),
}));

export const notificacoes = pgTable('notificacoes', {
  id: uuid('id').primaryKey().defaultRandom(),
  encomendaId: uuid('encomenda_id').notNull().references(() => encomendas.id, { onDelete: 'cascade' }),
  moradorId: uuid('morador_id').notNull().references(() => moradores.id, { onDelete: 'cascade' }),
  tipo: notificacaoTipoEnum('tipo').notNull(),
  status: notificacaoStatusEnum('status').notNull().default('PENDENTE'),
  titulo: varchar('titulo', { length: 255 }),
  mensagem: text('mensagem'),
  enviadoEm: timestamp('enviado_em', { withTimezone: true }),
  lidoEm: timestamp('lido_em', { withTimezone: true }),
  erro: text('erro'),
  tentativas: integer('tentativas').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  idxEncomenda: index('idx_notificacoes_encomenda').on(table.encomendaId),
  idxMorador: index('idx_notificacoes_morador').on(table.moradorId),
  idxStatus: index('idx_notificacoes_status').on(table.status),
}));

export const usuarios = pgTable('usuarios', {
  id: uuid('id').primaryKey().defaultRandom(),
  condominioId: uuid('condominio_id').references(() => condominios.id, { onDelete: 'cascade' }),
  moradorId: uuid('morador_id').references(() => moradores.id, { onDelete: 'set null' }),
  email: varchar('email', { length: 255 }).unique().notNull(),
  senhaHash: varchar('senha_hash', { length: 255 }).notNull(),
  nomeCompleto: varchar('nome_completo', { length: 255 }).notNull(),
  papel: usuarioPapelEnum('papel').notNull().default('PORTARIA'),
  ativo: boolean('ativo').default(true),
  ultimoLogin: timestamp('ultimo_login', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  idxCondominio: index('idx_usuarios_condominio').on(table.condominioId),
  idxEmail: index('idx_usuarios_email').on(table.email),
}));

export const sessoes = pgTable('sessoes', {
  tokenHash: text('token_hash').primaryKey(),
  usuarioId: uuid('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  senhaVersao: text('senha_versao').notNull(),
  expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
  criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
});

export const auditoria = pgTable('auditoria', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
  encomendaId: uuid('encomenda_id').references(() => encomendas.id, { onDelete: 'set null' }),
  acao: varchar('acao', { length: 100 }).notNull(),
  dadosAnteriores: jsonb('dados_anteriores'),
  dadosNovos: jsonb('dados_novos'),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  idxEncomenda: index('idx_auditoria_encomenda').on(table.encomendaId),
  idxUsuario: index('idx_auditoria_usuario').on(table.usuarioId),
  idxCreatedAt: index('idx_auditoria_created_at').on(table.createdAt),
}));

// Relations
export const condominiosRelations = relations(condominios, ({ many }) => ({
  blocos: many(blocos),
  encomendas: many(encomendas),
  usuarios: many(usuarios),
}));

export const blocosRelations = relations(blocos, ({ one, many }) => ({
  condominio: one(condominios, { fields: [blocos.condominioId], references: [condominios.id] }),
  apartamentos: many(apartamentos),
  encomendas: many(encomendas),
}));

export const apartamentosRelations = relations(apartamentos, ({ one, many }) => ({
  bloco: one(blocos, { fields: [apartamentos.blocoId], references: [blocos.id] }),
  moradores: many(moradores),
  encomendas: many(encomendas),
}));

export const moradoresRelations = relations(moradores, ({ one, many }) => ({
  apartamento: one(apartamentos, { fields: [moradores.apartamentoId], references: [apartamentos.id] }),
  encomendas: many(encomendas),
  notificacoes: many(notificacoes),
}));

export const encomendasRelations = relations(encomendas, ({ one, many }) => ({
  condominio: one(condominios, { fields: [encomendas.condominioId], references: [condominios.id] }),
  bloco: one(blocos, { fields: [encomendas.blocoId], references: [blocos.id] }),
  apartamento: one(apartamentos, { fields: [encomendas.apartamentoId], references: [apartamentos.id] }),
  morador: one(moradores, { fields: [encomendas.moradorId], references: [moradores.id] }),
  notificacoes: many(notificacoes),
}));

export const notificacoesRelations = relations(notificacoes, ({ one }) => ({
  encomenda: one(encomendas, { fields: [notificacoes.encomendaId], references: [encomendas.id] }),
  morador: one(moradores, { fields: [notificacoes.moradorId], references: [moradores.id] }),
}));

export const usuariosRelations = relations(usuarios, ({ one }) => ({
  condominio: one(condominios, { fields: [usuarios.condominioId], references: [condominios.id] }),
}));

export const auditoriaRelations = relations(auditoria, ({ one }) => ({
  usuario: one(usuarios, { fields: [auditoria.usuarioId], references: [usuarios.id] }),
  encomenda: one(encomendas, { fields: [auditoria.encomendaId], references: [encomendas.id] }),
}));

// Types
export type Condominio = typeof condominios.$inferSelect;
export type NewCondominio = typeof condominios.$inferInsert;

export type Bloco = typeof blocos.$inferSelect;
export type NewBloco = typeof blocos.$inferInsert;

export type Apartamento = typeof apartamentos.$inferSelect;
export type NewApartamento = typeof apartamentos.$inferInsert;

export type Morador = typeof moradores.$inferSelect;
export type NewMorador = typeof moradores.$inferInsert;

export type Encomenda = typeof encomendas.$inferSelect;
export type NewEncomenda = typeof encomendas.$inferInsert;

export type Notificacao = typeof notificacoes.$inferSelect;
export type NewNotificacao = typeof notificacoes.$inferInsert;

export type Usuario = typeof usuarios.$inferSelect;
export type NewUsuario = typeof usuarios.$inferInsert;

export type Auditoria = typeof auditoria.$inferSelect;
export type NewAuditoria = typeof auditoria.$inferInsert;
