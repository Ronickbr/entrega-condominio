import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { encomendaService } from '../services/encomenda.service';
import { authMiddleware, requirePapel } from '../middleware/auth';
import { condominiumFor, residentIdFor } from '../middleware/access';
import { EncomendaStatus } from '../types/enums';
import { db } from '../db/client';
import { blocos, apartamentos, moradores } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import { redactSensitive } from '../lib/redact';
import { parsearCodigoBarras } from '../lib/scan-label';

const toIso = (d: Date | string | null | undefined): string | null =>
  d ? (d instanceof Date ? d.toISOString() : d) : null;

const criarEncomendaSchema = z.object({
  codigoRastreamento: z.string().max(255).optional(),
  condominioId: z.string().uuid().optional(),
  blocoId: z.string().uuid(),
  apartamentoId: z.string().uuid(),
  quantidadeVolumes: z.number().int().positive().default(1),
  dadosEtiqueta: z.record(z.string(), z.unknown()).optional(),
  observacoes: z.string().max(5000).optional(),
  codigoRecebimento: z.string().max(50).optional(), // Código enviado pela transportadora
});

const registrarRetiradaSchema = z.object({
  encomendaId: z.string().uuid(),
  retiradoPor: z.string().uuid(), // morador ID
  assinaturaDigital: z.string().max(700000).regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, 'Assinatura deve ser uma imagem PNG válida'),
});

const atualizarCodigoRecebimentoSchema = z.object({
  codigoRecebimento: z.string().min(1, 'Código de recebimento é obrigatório').max(50),
});

const visualizarCodigoRecebimentoResponseSchema = z.object({
  codigoRecebimento: z.string().nullable(),
  recebidoEm: z.string().datetime().nullable().nullable(),
  message: z.string().optional(),
});

const listarEncomendasQuerySchema = z.object({
  condominioId: z.string().uuid().optional(),
  status: z.string().transform(value => value.split(',')).pipe(z.array(z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']))).optional(),
  blocoId: z.string().uuid().optional(),
  apartamentoId: z.string().uuid().optional(),
  moradorId: z.string().uuid().optional(),
  search: z.string().trim().max(255).optional(),
  dataInicio: z.string().datetime().optional(),
  dataFim: z.string().datetime().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const encomendasRoutes: FastifyPluginAsyncZod = async (app) => {
  // Middleware de autenticação para todas as rotas
  app.addHook('preHandler', authMiddleware);
  app.addHook('preHandler', async (request: any, reply: any) => {
    if (request.user?.papel !== 'ADMIN' && !request.user?.condominioId) return reply.status(403).send({ message: 'Usuário sem condomínio' });
  });

  // POST /encomendas - Registrar nova encomenda
  app.post('/', {
    preHandler: requirePapel('PORTARIA', 'SINDICO', 'ADMIN'),
    schema: {
      body: criarEncomendaSchema,
      response: {
        201: z.object({
          id: z.string().uuid(),
          codigoRastreamento: z.string().nullable(),
          condominioId: z.string().uuid(),
          blocoId: z.string().uuid(),
          apartamentoId: z.string().uuid(),
          moradorId: z.string().uuid().nullable(),
          quantidadeVolumes: z.number(),
          status: z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']),
          recebidoEm: z.string().datetime().nullable(),
        }),
      },
    },
  }, async (request: any, reply: any) => {
    const data = request.body;
    const condominioId = condominiumFor(request.user, data.condominioId);
    if (!condominioId) return reply.status(400).send({ message: 'Condomínio é obrigatório' });
    const apartamento = await db.query.apartamentos.findFirst({ where: eq(apartamentos.id, data.apartamentoId), with: { bloco: true } });
    if (!apartamento || apartamento.blocoId !== data.blocoId || apartamento.bloco.condominioId !== condominioId) return reply.status(400).send({ message: 'Bloco e apartamento não pertencem ao condomínio' });
    const encomenda = await encomendaService.criar({
      ...data,
      condominioId,
      recebidoPor: request.user.sub,
    });

    return reply.status(201).send({
      ...encomenda,
      recebidoEm: toIso(encomenda.recebidoEm),
    });
  });

  // POST /encomendas/scan - Processar escaneamento de etiqueta
  app.post('/scan', {
    preHandler: requirePapel('PORTARIA', 'SINDICO', 'ADMIN'),
    schema: {
      body: z.object({
        codigoBarras: z.string().trim().min(1).max(255),
        condominioId: z.string().uuid(),
      }),
      response: {
        200: z.object({
          encomenda: z.object({
            id: z.string(),
            codigoRastreamento: z.string().nullable(),
            bloco: z.object({ identificador: z.string() }),
            apartamento: z.object({ numero: z.string() }),
            morador: z.object({ nomeCompleto: z.string() }).nullable(),
            status: z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']),
          }).nullable(),
          moradorEncontrado: z.boolean(),
          mensagem: z.string(),
        }),
      },
    },
  }, async (request: any, reply: any) => {
    const { codigoBarras, condominioId } = request.body;
    if (request.user.papel !== 'ADMIN' && (!request.user.condominioId || request.user.condominioId !== condominioId)) return reply.status(403).send({ message: 'Sem permissão' });

    // Tentar encontrar encomenda existente com esse código
    const encomendaExistente = await encomendaService.buscarPorCodigoRastreamento(codigoBarras, condominioId);
    if (encomendaExistente) {
      return reply.send({
        encomenda: encomendaExistente,
        moradorEncontrado: !!encomendaExistente.morador,
        mensagem: 'Encomenda já registrada com este código',
      });
    }

    // Tentar parsear o código de barras para extrair bloco/apartamento
    // Formato esperado: "BLOCO-APTO-CODIGO" ou similar
    const dadosExtraidos = parsearCodigoBarras(codigoBarras);

    if (!dadosExtraidos) {
      return reply.send({
        encomenda: null,
        moradorEncontrado: false,
        mensagem: 'Não foi possível extrair bloco/apartamento do código. Insira manualmente.',
      });
    }

    // Buscar bloco e apartamento
    const bloco = await db.query.blocos.findFirst({
      where: and(
        eq(blocos.condominioId, condominioId),
        eq(blocos.identificador, dadosExtraidos.bloco)
      ),
    });

    if (!bloco) {
      return reply.send({
        encomenda: null,
        moradorEncontrado: false,
        mensagem: `Bloco ${dadosExtraidos.bloco} não encontrado neste condomínio`,
      });
    }

    const apartamento = await db.query.apartamentos.findFirst({
      where: and(
        eq(apartamentos.blocoId, bloco.id),
        eq(apartamentos.numero, dadosExtraidos.apartamento)
      ),
    });

    if (!apartamento) {
      return reply.send({
        encomenda: null,
        moradorEncontrado: false,
        mensagem: `Apartamento ${dadosExtraidos.apartamento} não encontrado no bloco ${dadosExtraidos.bloco}`,
      });
    }

    const morador = await db.query.moradores.findFirst({
      where: and(
        eq(moradores.apartamentoId, apartamento.id),
        eq(moradores.ativo, true)
      ),
    });

    // Retorna dados para preencher formulário
    return reply.send({
      encomenda: {
        id: '',
        codigoRastreamento: codigoBarras,
        bloco: { identificador: bloco.identificador },
        apartamento: { numero: apartamento.numero },
        morador: morador ? { nomeCompleto: morador.nomeCompleto } : null,
        status: 'RECEBIDA' as const,
      },
      moradorEncontrado: !!morador,
      mensagem: morador
        ? `Morador encontrado: ${morador.nomeCompleto}`
        : 'Morador não cadastrado. Cadastre o morador ou continue mesmo assim.',
    });
  });

  // GET /encomendas - Listar encomendas com filtros
  app.get('/', {
    schema: {
      querystring: listarEncomendasQuerySchema,
      response: {
        200: z.object({
          items: z.array(z.object({
            id: z.string().uuid(),
            codigoRastreamento: z.string().nullable(),
            condominioId: z.string().uuid(),
            blocoId: z.string().uuid(),
            apartamentoId: z.string().uuid(),
            moradorId: z.string().uuid().nullable(),
            codigoRecebimento: z.string().nullable(),
            quantidadeVolumes: z.number(),
            status: z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']),
            recebidoEm: z.string().datetime().nullable(),
            condominio: z.object({ nome: z.string() }),
            bloco: z.object({ identificador: z.string() }),
            apartamento: z.object({ numero: z.string() }),
            morador: z.object({ nomeCompleto: z.string() }).nullable(),
          })),
          total: z.number(),
          page: z.number(),
          limit: z.number(),
          totalPages: z.number(),
        }),
      },
    },
  }, async (request: any, reply: any) => {
    const query = request.query;
    if (request.user.papel !== 'ADMIN' && !request.user.condominioId) return reply.status(403).send({ message: 'Usuário sem condomínio' });
    const residentId = request.user.papel === 'MORADOR' ? await residentIdFor(request.user) : undefined;
    if (request.user.papel === 'MORADOR' && !residentId) return reply.status(403).send({ message: 'Cadastro de morador não vinculado à conta' });

    const filtros = {
      condominioId: condominiumFor(request.user, query.condominioId),
      status: query.status as EncomendaStatus[] | undefined,
      blocoId: query.blocoId,
      apartamentoId: query.apartamentoId,
      moradorId: residentId || query.moradorId,
      search: query.search,
      dataInicio: query.dataInicio ? new Date(query.dataInicio) : undefined,
      dataFim: query.dataFim ? new Date(query.dataFim) : undefined,
      page: query.page,
      limit: query.limit,
    };

    const resultado = await encomendaService.listar(filtros);
    return reply.send({
      ...resultado,
      items: resultado.items.map((item) => ({
        ...item,
        recebidoEm: toIso(item.recebidoEm),
      })),
    });
  });

  // GET /encomendas/:id - Detalhes da encomenda
  app.get('/:id', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: {
        200: z.object({
          id: z.string().uuid(),
          codigoRastreamento: z.string().nullable(),
          condominioId: z.string().uuid(),
          blocoId: z.string().uuid(),
          apartamentoId: z.string().uuid(),
          moradorId: z.string().uuid().nullable(),
          quantidadeVolumes: z.number(),
          status: z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']),
          dadosEtiqueta: z.record(z.string(), z.unknown()).nullable(),
          recebidoPor: z.string().nullable(),
          recebidoEm: z.string().datetime().nullable(),
          notificadoEm: z.string().datetime().nullable(),
          retiradoPor: z.string().nullable(),
          retiradoEm: z.string().datetime().nullable(),
          assinaturaDigital: z.string().nullable(),
          observacoes: z.string().nullable(),
          codigoRecebimento: z.string().nullable(),
          codigoRecebimentoRecebidoEm: z.string().datetime().nullable(),
          condominio: z.object({ nome: z.string() }),
          bloco: z.object({ identificador: z.string() }),
          apartamento: z.object({ numero: z.string() }),
          morador: z.object({
            id: z.string().uuid(),
            nomeCompleto: z.string(),
            email: z.string().nullable(),
            telefone: z.string().nullable(),
          }).nullable(),
          notificacoes: z.array(z.object({
            id: z.string().uuid(),
            tipo: z.enum(['PUSH', 'EMAIL', 'SMS', 'WHATSAPP']),
            status: z.enum(['ENVIADA', 'FALHOU', 'LIDA', 'PENDENTE']),
            titulo: z.string().nullable(),
            mensagem: z.string().nullable(),
            enviadoEm: z.string().datetime().nullable(),
          })),
        }),
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;
    const encomenda = await encomendaService.buscarPorId(id);

    if (!encomenda) {
      return reply.status(404).send({ message: 'Encomenda não encontrada' });
    }

    // Verificar permissão: usuário só vê encomendas do seu condomínio
    if ((request.user.papel !== 'ADMIN' && encomenda.condominioId !== request.user.condominioId) || (request.user.papel === 'MORADOR' && (!encomenda.moradorId || encomenda.moradorId !== await residentIdFor(request.user)))) {
      return reply.status(403).send({ message: 'Sem permissão para ver esta encomenda' });
    }

    return reply.send({
      ...encomenda,
      dadosEtiqueta: (encomenda.dadosEtiqueta as Record<string, unknown> | null) ?? null,
      recebidoEm: toIso(encomenda.recebidoEm),
      notificadoEm: toIso(encomenda.notificadoEm),
      retiradoEm: toIso(encomenda.retiradoEm),
      codigoRecebimentoRecebidoEm: toIso(encomenda.codigoRecebimentoRecebidoEm),
      notificacoes: encomenda.notificacoes.map((n) => ({
        ...n,
        enviadoEm: toIso(n.enviadoEm),
      })),
    });
  });

  // PUT /encomendas/:id/retirada - Registrar retirada com assinatura
  app.put('/:id/retirada', {
    preHandler: requirePapel('PORTARIA', 'SINDICO', 'ADMIN'),
    schema: {
      params: z.object({ id: z.string().uuid() }),
      body: registrarRetiradaSchema,
      response: {
        200: z.object({
          id: z.string().uuid(),
          status: z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']),
          retiradoPor: z.string().nullable(),
          retiradoEm: z.string().datetime().nullable(),
          assinaturaDigital: z.string().nullable(),
        }),
        400: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;
    const { retiradoPor, assinaturaDigital } = request.body;
    const target = await encomendaService.buscarPorId(id);
    if (!target) return reply.status(404).send({ message: 'Encomenda não encontrada' });
    if (request.user.papel !== 'ADMIN' && target.condominioId !== request.user.condominioId) return reply.status(403).send({ message: 'Sem permissão' });
    if (target.moradorId !== retiradoPor) return reply.status(400).send({ message: 'Morador não corresponde à encomenda' });

    try {
      const encomenda = await encomendaService.registrarRetirada({
        encomendaId: id,
        retiradoPor,
        assinaturaDigital,
        usuarioId: request.user.sub,
      });

      return reply.send({
        ...encomenda,
        retiradoEm: toIso(encomenda.retiradoEm),
      });
    } catch (error) {
      if (error instanceof Error && (error.message === 'Encomenda já retirada ou indisponível' || error.message === 'Encomenda já foi retirada' || error.message.startsWith('Encomenda com status '))) return reply.status(400).send({ message: error.message });
      throw error;
    }
  });

  // PUT /encomendas/:id/codigo-recebimento - Atualizar código de recebimento (porteiro)
  app.put('/:id/codigo-recebimento', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
      body: atualizarCodigoRecebimentoSchema,
      response: {
        200: z.object({
          id: z.string().uuid(),
          codigoRecebimento: z.string().nullable(),
          codigoRecebimentoRecebidoEm: z.string().datetime().nullable(),
        }),
        400: z.object({ message: z.string() }),
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;
    const { codigoRecebimento } = request.body;

    // Apenas porteiro, síndico ou admin podem atualizar
    if (!['PORTARIA', 'SINDICO', 'ADMIN'].includes(request.user.papel)) {
      return reply.status(403).send({ message: 'Apenas porteiros e administradores podem atualizar o código de recebimento' });
    }
    const target = await encomendaService.buscarPorId(id);
    if (!target) return reply.status(404).send({ message: 'Encomenda não encontrada' });
    if (request.user.papel !== 'ADMIN' && target.condominioId !== request.user.condominioId) return reply.status(403).send({ message: 'Sem permissão' });

    try {
      const encomenda = await encomendaService.atualizarCodigoRecebimento(id, codigoRecebimento, request.user.sub);
      return reply.send({
        id: encomenda.id,
        codigoRecebimento: encomenda.codigoRecebimento,
        codigoRecebimentoRecebidoEm: toIso(encomenda.codigoRecebimentoRecebidoEm),
      });
    } catch (error) { throw error; }
  });

  // GET /encomendas/:id/codigo-recebimento - Visualizar código de recebimento (porteiro, síndico, admin, morador dono)
  app.get('/:id/codigo-recebimento', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: {
        200: visualizarCodigoRecebimentoResponseSchema,
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;

    // Morador só pode ver se for o dono da encomenda
    const encomenda = await encomendaService.buscarPorId(id);
    if (!encomenda) {
      return reply.status(404).send({ message: 'Encomenda não encontrada' });
    }

    const isOwner = request.user.papel === 'MORADOR' && !!encomenda.moradorId && encomenda.moradorId === await residentIdFor(request.user);
    const isStaff = request.user.papel === 'ADMIN' || (['PORTARIA', 'SINDICO'].includes(request.user.papel) && encomenda.condominioId === request.user.condominioId);

    if (!isOwner && !isStaff) {
      return reply.status(403).send({ message: 'Sem permissão para visualizar código de recebimento' });
    }

    try {
      const resultado = await encomendaService.visualizarCodigoRecebimento(id, request.user.sub);
      return reply.send({
        ...resultado,
        recebidoEm: toIso(resultado.recebidoEm),
      });
    } catch (error) { throw error; }
  });

  // GET /encomendas/pendentes - Encomendas não retiradas
  app.get('/pendentes/listar', {
    preHandler: requirePapel('PORTARIA', 'SINDICO', 'ADMIN'),
    schema: {
      querystring: z.object({
        condominioId: z.string().uuid().optional(),
        diasMinimos: z.coerce.number().int().nonnegative().default(0),
      }),
      response: {
        200: z.array(z.object({
          id: z.string().uuid(),
          codigoRastreamento: z.string().nullable(),
          condominio: z.object({ nome: z.string() }),
          bloco: z.object({ identificador: z.string() }),
          apartamento: z.object({ numero: z.string() }),
          morador: z.object({ nomeCompleto: z.string() }).nullable(),
          quantidadeVolumes: z.number(),
          recebidoEm: z.string().datetime().nullable(),
          diasPendente: z.number(),
        })),
      },
    },
  }, async (request: any, reply: any) => {
    const { condominioId, diasMinimos } = request.query;
    const encomendas = await encomendaService.buscarPendentes(
      condominiumFor(request.user, condominioId),
      diasMinimos
    );
    const agora = Date.now();
    return reply.send(
      encomendas.map((e) => ({
        ...e,
        recebidoEm: toIso(e.recebidoEm),
        diasPendente: e.recebidoEm
          ? Math.max(0, Math.floor((agora - new Date(e.recebidoEm).getTime()) / (1000 * 60 * 60 * 24)))
          : 0,
      }))
    );
  });

  // GET /encomendas/resumo/dashboard - Resumo para dashboard
  app.get('/resumo/dashboard', {
    preHandler: requirePapel('SINDICO', 'ADMIN'),
    schema: {
      querystring: z.object({
        condominioId: z.string().uuid().optional(),
      }),
      response: {
        200: z.object({
          RECEBIDA: z.number(),
          NOTIFICADA: z.number(),
          RETIRADA: z.number(),
          DEVOLVIDA: z.number(),
          EXTRAVIADA: z.number(),
          total: z.number(),
        }),
      },
    },
  }, async (request: any, reply: any) => {
    const { condominioId } = request.query;
    const resumo = await encomendaService.obterResumo(condominiumFor(request.user, condominioId));
    return reply.send(resumo);
  });

  // GET /encomendas/:id/historico - Histórico de auditoria
  app.get('/:id/historico', {
    preHandler: requirePapel('PORTARIA', 'SINDICO', 'ADMIN'),
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: {
        200: z.array(z.object({
          id: z.string().uuid(),
          acao: z.string(),
          dadosAnteriores: z.record(z.string(), z.unknown()).nullable(),
          dadosNovos: z.record(z.string(), z.unknown()).nullable(),
          createdAt: z.string().datetime(),
          usuario: z.object({
            nomeCompleto: z.string(),
            papel: z.string(),
          }).nullable(),
        })),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;
    const target = await encomendaService.buscarPorId(id);
    if (!target) return reply.status(404).send({ message: 'Encomenda não encontrada' });
    if (request.user.papel !== 'ADMIN' && target.condominioId !== request.user.condominioId) return reply.status(403).send({ message: 'Sem permissão' });
    const historico = await encomendaService.buscarHistorico(id);
    return reply.send(
      historico.map((h) => ({
        ...h,
        dadosAnteriores: (redactSensitive(h.dadosAnteriores) as Record<string, unknown> | null) ?? null,
        dadosNovos: (redactSensitive(h.dadosNovos) as Record<string, unknown> | null) ?? null,
        createdAt: toIso(h.createdAt) ?? new Date().toISOString(),
      }))
    );
  });
};

