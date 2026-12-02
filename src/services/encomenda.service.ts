import { db } from '../db/client';
import {
  encomendas,
  moradores,
  notificacoes,
  apartamentos,
  blocos,
  condominios,
  usuarios,
  auditoria,
} from '../db/schema';
import { eq, and, desc, asc, inArray, sql, gte, lte, count, isNull } from 'drizzle-orm';
import { EncomendaStatus, NotificacaoTipo, NotificacaoStatus } from '../types/enums';
import { redactSensitive } from '../lib/redact';

export interface CriarEncomendaDTO {
  codigoRastreamento?: string;
  condominioId: string;
  blocoId: string;
  apartamentoId: string;
  quantidadeVolumes: number;
  dadosEtiqueta?: Record<string, unknown>;
  recebidoPor: string;
  observacoes?: string;
  codigoRecebimento?: string; // Código enviado pela transportadora ao destinatário
}

export interface RegistrarRetiradaDTO {
  encomendaId: string;
  retiradoPor: string; // morador ID
  assinaturaDigital: string; // base64 ou SVG
  usuarioId: string; // porteiro que confirmou
}

export interface ListarEncomendasFiltros {
  condominioId?: string;
  status?: EncomendaStatus[];
  blocoId?: string;
  apartamentoId?: string;
  moradorId?: string;
  search?: string;
  dataInicio?: Date;
  dataFim?: Date;
  page?: number;
  limit?: number;
  includeSignature?: boolean;
}

export class EncomendaService {
  // Criar nova encomenda
  async criar(data: CriarEncomendaDTO) {
    // Buscar morador do apartamento (se existir)
    const morador = await db.query.moradores.findFirst({
      where: and(
        eq(moradores.apartamentoId, data.apartamentoId),
        eq(moradores.ativo, true)
      ),
    });

    const [encomenda] = await db.insert(encomendas).values({
      codigoRastreamento: data.codigoRastreamento,
      condominioId: data.condominioId,
      blocoId: data.blocoId,
      apartamentoId: data.apartamentoId,
      moradorId: morador?.id,
      quantidadeVolumes: data.quantidadeVolumes,
      status: 'RECEBIDA',
      dadosEtiqueta: data.dadosEtiqueta,
      recebidoPor: data.recebidoPor,
      observacoes: data.observacoes,
      codigoRecebimento: data.codigoRecebimento,
      codigoRecebimentoRecebidoEm: data.codigoRecebimento ? new Date() : null,
    }).returning();

    // Registrar auditoria
    await this.registrarAuditoria({
      usuarioId: data.recebidoPor,
      encomendaId: encomenda.id,
      acao: 'CRIADA',
      dadosNovos: encomenda,
    });

    // Se tem morador, enviar notificação
    if (morador) {
      await this.notificarMorador(encomenda.id, morador.id);
    }

    return encomenda;
  }

  // Buscar encomenda por ID com relacionamentos
  async buscarPorId(id: string) {
    return db.query.encomendas.findFirst({
      where: eq(encomendas.id, id),
      with: {
        condominio: true,
        bloco: true,
        apartamento: true,
        morador: true,
        notificacoes: true,
      },
    });
  }

  // Buscar encomenda por código de rastreamento
  async buscarPorCodigoRastreamento(codigo: string, condominioId: string) {
    return db.query.encomendas.findFirst({
      where: and(eq(encomendas.codigoRastreamento, codigo), eq(encomendas.condominioId, condominioId)),
      orderBy: desc(encomendas.createdAt),
      with: {
        condominio: true,
        bloco: true,
        apartamento: true,
        morador: true,
      },
    });
  }

  // Listar encomendas com filtros e paginação
  async listar(filtros: ListarEncomendasFiltros = {}) {
    const {
      condominioId,
      status,
      blocoId,
      apartamentoId,
      moradorId,
      search,
      dataInicio,
      dataFim,
      page = 1,
      limit = 20,
      includeSignature = false,
    } = filtros;

    const conditions = [];

    if (condominioId) conditions.push(eq(encomendas.condominioId, condominioId));
    if (status && status.length > 0) conditions.push(inArray(encomendas.status, status));
    if (blocoId) conditions.push(eq(encomendas.blocoId, blocoId));
    if (apartamentoId) conditions.push(eq(encomendas.apartamentoId, apartamentoId));
    if (moradorId) conditions.push(eq(encomendas.moradorId, moradorId));
    if (search?.trim()) {
      const term = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push(sql`(${encomendas.codigoRastreamento} ILIKE ${term} OR EXISTS (SELECT 1 FROM moradores m WHERE m.id = ${encomendas.moradorId} AND m.nome_completo ILIKE ${term}) OR EXISTS (SELECT 1 FROM blocos b WHERE b.id = ${encomendas.blocoId} AND b.identificador ILIKE ${term}) OR EXISTS (SELECT 1 FROM apartamentos a WHERE a.id = ${encomendas.apartamentoId} AND a.numero ILIKE ${term}))`);
    }
    if (dataInicio) conditions.push(gte(encomendas.recebidoEm, dataInicio));
    if (dataFim) conditions.push(lte(encomendas.recebidoEm, dataFim));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, total] = await Promise.all([
      db.query.encomendas.findMany({
        where: whereClause,
        columns: {
          id: true, codigoRastreamento: true, condominioId: true, blocoId: true,
          apartamentoId: true, moradorId: true, quantidadeVolumes: true,
          status: true, recebidoEm: true, notificadoEm: true, retiradoEm: true,
          codigoRecebimento: true, assinaturaDigital: includeSignature,
        },
        with: {
          condominio: { columns: { nome: true } },
          bloco: { columns: { identificador: true } },
          apartamento: { columns: { numero: true } },
          morador: { columns: { nomeCompleto: true } },
        },
        orderBy: desc(encomendas.recebidoEm),
        limit,
        offset: (page - 1) * limit,
      }),
      db.select({ count: count() }).from(encomendas).where(whereClause),
    ]);

    return {
      items,
      total: total[0].count,
      page,
      limit,
      totalPages: Math.ceil(total[0].count / limit),
    };
  }

  // Registrar retirada com assinatura
  async registrarRetirada(data: RegistrarRetiradaDTO) {
    const encomenda = await this.buscarPorId(data.encomendaId);
    if (!encomenda) {
      throw new Error('Encomenda não encontrada');
    }

    if (encomenda.status === 'RETIRADA') {
      throw new Error('Encomenda já foi retirada');
    }

    if (encomenda.status === 'DEVOLVIDA' || encomenda.status === 'EXTRAVIADA') {
      throw new Error(`Encomenda com status ${encomenda.status} não pode ser retirada`);
    }

    const [encomendaAtualizada] = await db.update(encomendas)
      .set({
        status: 'RETIRADA',
        retiradoPor: data.retiradoPor,
        retiradoEm: new Date(),
        assinaturaDigital: data.assinaturaDigital,
        updatedAt: new Date(),
      })
      .where(and(eq(encomendas.id, data.encomendaId), inArray(encomendas.status, ['RECEBIDA', 'NOTIFICADA'])))
      .returning();
    if (!encomendaAtualizada) throw new Error('Encomenda já retirada ou indisponível');

    await this.registrarAuditoria({
      usuarioId: data.usuarioId,
      encomendaId: data.encomendaId,
      acao: 'RETIRADA',
      dadosAnteriores: encomenda,
      dadosNovos: encomendaAtualizada,
    });

    return encomendaAtualizada;
  }

  // Porteiro/morador visualiza código de recebimento
  async visualizarCodigoRecebimento(encomendaId: string, usuarioId: string) {
    const encomenda = await this.buscarPorId(encomendaId);
    if (!encomenda) {
      throw new Error('Encomenda não encontrada');
    }

    if (!encomenda.codigoRecebimento) {
      return { 
        codigoRecebimento: null, 
        recebidoEm: null,
        message: 'Nenhum código de recebimento cadastrado para esta encomenda' 
      };
    }

    await this.registrarAuditoria({
      usuarioId,
      encomendaId,
      acao: 'CODIGO_RECEBIMENTO_VISUALIZADO',
      dadosNovos: { codigoRecebimento: encomenda.codigoRecebimento },
    });

    return { 
      codigoRecebimento: encomenda.codigoRecebimento, 
      recebidoEm: encomenda.codigoRecebimentoRecebidoEm 
    };
  }

  // Atualizar código de recebimento (pode ser feito pelo porteiro ao registrar a encomenda)
  async atualizarCodigoRecebimento(encomendaId: string, codigoRecebimento: string, usuarioId: string) {
    const encomenda = await this.buscarPorId(encomendaId);
    if (!encomenda) {
      throw new Error('Encomenda não encontrada');
    }

    const [encomendaAtualizada] = await db.update(encomendas)
      .set({
        codigoRecebimento,
        codigoRecebimentoRecebidoEm: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(encomendas.id, encomendaId))
      .returning();

    await this.registrarAuditoria({
      usuarioId,
      encomendaId,
      acao: 'CODIGO_RECEBIMENTO_ATUALIZADO',
      dadosAnteriores: { codigoRecebimento: encomenda.codigoRecebimento },
      dadosNovos: { codigoRecebimento },
    });

    // Se tem morador e o código foi adicionado agora, notificar
    if (encomenda.moradorId && !encomenda.codigoRecebimento) {
      await this.notificarMorador(encomendaId, encomenda.moradorId);
    }

    return encomendaAtualizada;
  }

  // Notificar morador
  async notificarMorador(encomendaId: string, moradorId: string) {
    const encomenda = await this.buscarPorId(encomendaId);
    const morador = await db.query.moradores.findFirst({
      where: eq(moradores.id, moradorId),
    });

    if (!encomenda || !morador) return;

    const tiposNotificacao = this.obterTiposNotificacao(morador);

    let mensagem = `Olá ${morador.nomeCompleto}, chegou uma encomenda para você (Apto ${encomenda.apartamento.numero}, Bloco ${encomenda.bloco.identificador}). Por favor, retire na portaria.`;
    
    // Se há código de recebimento, incluir na notificação
    if (encomenda.codigoRecebimento) {
      mensagem += ` Código de recebimento: ${encomenda.codigoRecebimento}. Apresente este código ao porteiro para retirar.`;
    }

    for (const tipo of tiposNotificacao) {
      await this.criarNotificacao({
        encomendaId,
        moradorId,
        tipo,
        titulo: 'Encomenda na Portaria',
        mensagem,
      });
    }

    // As notificações permanecem pendentes até que um provedor real confirme o envio.
  }

  // Obter tipos de notificação baseados na preferência do morador
  private obterTiposNotificacao(morador: typeof moradores.$inferSelect): NotificacaoTipo[] {
    const preferencia = morador.preferenciaNotificacao as NotificacaoTipo;
    const tipos: NotificacaoTipo[] = [];

    // Sempre tenta push se tiver token
    if (morador.pushToken) {
      tipos.push('PUSH');
    }

    // Adiciona preferência do morador
    if (preferencia && !tipos.includes(preferencia)) {
      tipos.push(preferencia);
    }

    // Fallback para email se tiver
    if (morador.email && !tipos.includes('EMAIL')) {
      tipos.push('EMAIL');
    }

    return tipos.length > 0 ? tipos : ['PUSH'];
  }

  // Criar registro de notificação
  private async criarNotificacao(data: {
    encomendaId: string;
    moradorId: string;
    tipo: NotificacaoTipo;
    titulo: string;
    mensagem: string;
  }) {
    const [notificacao] = await db.insert(notificacoes).values({
      encomendaId: data.encomendaId,
      moradorId: data.moradorId,
      tipo: data.tipo,
      status: 'PENDENTE',
      titulo: data.titulo,
      mensagem: data.mensagem,
    }).returning();

    return notificacao;
  }

  // Enviar notificação (integração com provedores)
  async enviarNotificacao(notificacaoId: string) {
    const notificacao = await db.query.notificacoes.findFirst({
      where: eq(notificacoes.id, notificacaoId),
    });
    if (!notificacao) return false;
    // Não há provedor configurado: manter pendente até confirmação real.
    return false;
  }

  // Buscar encomendas pendentes (não retiradas)
  async buscarPendentes(condominioId?: string, diasMinimos = 0) {
    const conditions = [
      inArray(encomendas.status, ['RECEBIDA', 'NOTIFICADA']),
    ];

    if (condominioId) {
      conditions.push(eq(encomendas.condominioId, condominioId));
    }

    if (diasMinimos > 0) {
      const dataLimite = new Date();
      dataLimite.setDate(dataLimite.getDate() - diasMinimos);
      conditions.push(lte(encomendas.recebidoEm, dataLimite));
    }

    return db.query.encomendas.findMany({
      where: and(...conditions),
      columns: { id: true, codigoRastreamento: true, quantidadeVolumes: true, recebidoEm: true },
      with: {
        condominio: { columns: { nome: true } },
        bloco: { columns: { identificador: true } },
        apartamento: { columns: { numero: true } },
        morador: { columns: { nomeCompleto: true } },
      },
      orderBy: asc(encomendas.recebidoEm),
    });
  }

  // Dashboard - resumo por status
  async obterResumo(condominioId?: string) {
    const conditions = condominioId ? [eq(encomendas.condominioId, condominioId)] : [];

    const resultados = await db.select({
      status: encomendas.status,
      total: count(),
    })
    .from(encomendas)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(encomendas.status);

    const resumo = {
      RECEBIDA: 0,
      NOTIFICADA: 0,
      RETIRADA: 0,
      DEVOLVIDA: 0,
      EXTRAVIADA: 0,
      total: 0,
    };

    for (const r of resultados) {
      resumo[r.status as keyof typeof resumo] = r.total;
      resumo.total += r.total;
    }

    return resumo;
  }

  // Registrar auditoria
  private async registrarAuditoria(data: {
    usuarioId: string;
    encomendaId: string;
    acao: string;
    dadosAnteriores?: Record<string, unknown>;
    dadosNovos?: Record<string, unknown>;
  }) {
    await db.insert(auditoria).values({
      usuarioId: data.usuarioId,
      encomendaId: data.encomendaId,
      acao: data.acao,
      dadosAnteriores: redactSensitive(data.dadosAnteriores) as Record<string, unknown> | undefined,
      dadosNovos: redactSensitive(data.dadosNovos) as Record<string, unknown> | undefined,
    });
  }

  // Buscar histórico de auditoria de uma encomenda
  async buscarHistorico(encomendaId: string) {
    return db.query.auditoria.findMany({
      where: eq(auditoria.encomendaId, encomendaId),
      with: { usuario: true },
      orderBy: desc(auditoria.createdAt),
    });
  }
}

export const encomendaService = new EncomendaService();
