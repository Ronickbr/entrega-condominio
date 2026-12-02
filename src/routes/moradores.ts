import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db } from '../db/client';
import { moradores, apartamentos, blocos, condominios } from '../db/schema';
import { eq, and, desc, count, inArray, ilike, or, sql } from 'drizzle-orm';
import { authMiddleware, requirePapel } from '../middleware/auth';
import { encomendaService } from '../services/encomenda.service';
import { residentIdFor } from '../middleware/access';

const criarMoradorSchema = z.object({
  apartamentoId: z.string().uuid(),
  nomeCompleto: z.string().trim().min(2).max(255),
  email: z.string().email().max(255).optional().nullable(),
  telefone: z.string().max(20).optional().nullable(),
  pushToken: z.string().max(500).optional().nullable(),
  preferenciaNotificacao: z.enum(['PUSH', 'EMAIL', 'SMS', 'WHATSAPP']).default('PUSH'),
});

const atualizarMoradorSchema = z.object({
  nomeCompleto: z.string().trim().min(2).max(255).optional(),
  email: z.string().email().max(255).optional().nullable(),
  telefone: z.string().max(20).optional().nullable(),
  pushToken: z.string().max(500).optional().nullable(),
  preferenciaNotificacao: z.enum(['PUSH', 'EMAIL', 'SMS', 'WHATSAPP']).optional(),
  ativo: z.boolean().nullable().transform(v => v ?? false).optional(),
});

export const moradoresRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('preHandler', authMiddleware);
  app.addHook('preHandler', async (request: any, reply: any) => {
    if (request.user.papel === 'MORADOR' && !request.url.startsWith('/moradores/me/encomendas')) return reply.status(403).send({ message: 'Sem permissão' });
  });

  // GET /moradores - Listar moradores do condomínio
  app.get('/', {
    schema: {
      querystring: z.object({
        blocoId: z.string().uuid().optional(),
        apartamentoId: z.string().uuid().optional(),
        ativo: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
        search: z.string().trim().max(255).optional(),
        page: z.coerce.number().int().positive().default(1),
        limit: z.coerce.number().int().positive().max(100).default(50),
      }),
      response: {
        200: z.object({
          items: z.array(z.object({
            id: z.string().uuid(),
            nomeCompleto: z.string(),
            email: z.string().nullable(),
            telefone: z.string().nullable(),
            preferenciaNotificacao: z.string().nullable().transform(v => v ?? 'PUSH'),
            ativo: z.boolean().nullable().transform(v => v ?? false),
            apartamento: z.object({
              id: z.string().uuid(),
              numero: z.string(),
              bloco: z.object({
                id: z.string().uuid(),
                identificador: z.string(),
              }),
            }),
          })),
          total: z.number(),
          page: z.number(),
          limit: z.number(),
          totalPages: z.number(),
        }),
      },
    },
  }, async (request: any, reply: any) => {
    const { blocoId, apartamentoId, ativo, search, page, limit } = request.query;
    const condominioId = request.user!.condominioId!;

    if (apartamentoId) {
      const apto = await db.query.apartamentos.findFirst({ where: eq(apartamentos.id, apartamentoId), with: { bloco: true } });
      if (!apto || (request.user.papel !== 'ADMIN' && apto.bloco.condominioId !== condominioId)) return reply.status(403).send({ message: 'Sem permissão' });
    } else if (blocoId) {
      const bloco = await db.query.blocos.findFirst({ where: eq(blocos.id, blocoId) });
      if (!bloco || (request.user.papel !== 'ADMIN' && bloco.condominioId !== condominioId)) return reply.status(403).send({ message: 'Sem permissão' });
    }

    const conditions = [];
    if (apartamentoId) conditions.push(eq(moradores.apartamentoId, apartamentoId));
    else if (blocoId) conditions.push(inArray(moradores.apartamentoId, db.select({ id: apartamentos.id }).from(apartamentos).where(eq(apartamentos.blocoId, blocoId))));
    else if (condominioId) conditions.push(inArray(moradores.apartamentoId, db.select({ id: apartamentos.id }).from(apartamentos).innerJoin(blocos, eq(apartamentos.blocoId, blocos.id)).where(eq(blocos.condominioId, condominioId))));
    else return reply.send({ items: [], total: 0, page, limit, totalPages: 0 });
    if (ativo !== undefined) conditions.push(eq(moradores.ativo, ativo));
    if (search) {
      const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push(or(ilike(moradores.nomeCompleto, term), ilike(moradores.email, term), ilike(moradores.telefone, term), sql`EXISTS (SELECT 1 FROM apartamentos a WHERE a.id = ${moradores.apartamentoId} AND a.numero ILIKE ${term})`)!);
    }
    const [items, total] = await Promise.all([
      db.query.moradores.findMany({
        where: and(...conditions),
        with: {
          apartamento: {
            with: { bloco: true },
          },
        },
        orderBy: desc(moradores.nomeCompleto),
        limit,
        offset: (page - 1) * limit,
      }),
      db.select({ count: count() }).from(moradores).where(and(...conditions)),
    ]);

    const totalCount = Number(total[0]?.count || 0);
    return reply.send({
      items: items.map((m) => ({
        ...m,
        preferenciaNotificacao: m.preferenciaNotificacao ?? 'PUSH',
        ativo: m.ativo ?? false,
      })),
      total: totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    });
  });

  // GET /moradores/:id - Detalhes do morador
  app.get('/:id', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: {
        200: z.object({
          id: z.string().uuid(),
          nomeCompleto: z.string(),
          email: z.string().nullable(),
          telefone: z.string().nullable(),
          pushToken: z.string().nullable(),
          preferenciaNotificacao: z.string().nullable().transform(v => v ?? 'PUSH'),
          ativo: z.boolean().nullable().transform(v => v ?? false),
          dataMudanca: z.string().datetime().nullable(),
          observacoes: z.string().nullable(),
          apartamento: z.object({
            id: z.string().uuid(),
            numero: z.string(),
            andar: z.number().nullable(),
            bloco: z.object({
              id: z.string().uuid(),
              identificador: z.string(),
              condominio: z.object({ nome: z.string() }),
            }),
          }),
        }),
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;

    const morador = await db.query.moradores.findFirst({
      where: eq(moradores.id, id),
      with: {
        apartamento: {
          with: { bloco: { with: { condominio: true } } },
        },
      },
    });

    if (!morador) {
      return reply.status(404).send({ message: 'Morador não encontrado' });
    }

    // Verificar permissão
    if (request.user!.papel !== 'ADMIN' && morador.apartamento.bloco.condominioId !== request.user!.condominioId) {
      return reply.status(403).send({ message: 'Sem permissão' });
    }

    return reply.send({
      ...morador,
      preferenciaNotificacao: morador.preferenciaNotificacao ?? 'PUSH',
      ativo: morador.ativo ?? false,
      dataMudanca: morador.dataMudanca ? morador.dataMudanca.toISOString() : null,
    });
  });

  // POST /moradores - Cadastrar morador (apenas ADMIN/SINDICO)
  app.post('/', {
    preHandler: requirePapel('ADMIN', 'SINDICO'),
    schema: {
      body: criarMoradorSchema,
      response: {
        201: z.object({
          id: z.string().uuid(),
          nomeCompleto: z.string(),
          email: z.string().nullable(),
          telefone: z.string().nullable(),
          preferenciaNotificacao: z.string().nullable().transform(v => v ?? 'PUSH'),
          ativo: z.boolean().nullable().transform(v => v ?? false),
          apartamentoId: z.string().uuid(),
        }),
        400: z.object({ message: z.string() }),
        403: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const data = request.body;

    // Verificar se apartamento pertence ao condomínio do usuário
    const apartamento = await db.query.apartamentos.findFirst({
      where: eq(apartamentos.id, data.apartamentoId),
      with: { bloco: true },
    });

    if (!apartamento) {
      return reply.status(400).send({ message: 'Apartamento não encontrado' });
    }

    if (request.user!.papel === 'SINDICO' && apartamento.bloco.condominioId !== request.user!.condominioId) {
      return reply.status(403).send({ message: 'Apartamento não pertence ao seu condomínio' });
    }

    // Verificar se já existe morador ativo nesse apartamento
    const existente = await db.query.moradores.findFirst({
      where: and(
        eq(moradores.apartamentoId, data.apartamentoId),
        eq(moradores.ativo, true)
      ),
    });

    if (existente) {
      return reply.status(400).send({ message: 'Já existe morador ativo neste apartamento' });
    }

    const [morador] = await db.insert(moradores).values({
      ...data,
      ativo: true,
    }).returning();

    return reply.status(201).send({
      ...morador,
      preferenciaNotificacao: morador.preferenciaNotificacao ?? 'PUSH',
      ativo: morador.ativo ?? false,
    });
  });

  // PUT /moradores/:id - Atualizar morador
  app.put('/:id', {
    preHandler: requirePapel('ADMIN', 'SINDICO'),
    schema: {
      params: z.object({ id: z.string().uuid() }),
      body: atualizarMoradorSchema,
      response: {
        200: z.object({
          id: z.string().uuid(),
          nomeCompleto: z.string(),
          email: z.string().nullable(),
          telefone: z.string().nullable(),
          preferenciaNotificacao: z.string().nullable().transform(v => v ?? 'PUSH'),
          ativo: z.boolean().nullable().transform(v => v ?? false),
        }),
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;
    const data = request.body;

    const morador = await db.query.moradores.findFirst({
      where: eq(moradores.id, id),
      with: { apartamento: { with: { bloco: true } } },
    });

    if (!morador) {
      return reply.status(404).send({ message: 'Morador não encontrado' });
    }

    if (request.user!.papel === 'SINDICO' && morador.apartamento.bloco.condominioId !== request.user!.condominioId) {
      return reply.status(403).send({ message: 'Sem permissão' });
    }

    const [atualizado] = await db.update(moradores)
      .set(data)
      .where(eq(moradores.id, id))
      .returning();

    return reply.send({
      ...atualizado,
      preferenciaNotificacao: atualizado.preferenciaNotificacao ?? 'PUSH',
      ativo: atualizado.ativo ?? false,
    });
  });

  // DELETE /moradores/:id - Desativar morador (soft delete)
  app.delete('/:id', {
    preHandler: requirePapel('ADMIN', 'SINDICO'),
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: {
        200: z.object({ message: z.string() }),
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;

    const morador = await db.query.moradores.findFirst({
      where: eq(moradores.id, id),
      with: { apartamento: { with: { bloco: true } } },
    });

    if (!morador) {
      return reply.status(404).send({ message: 'Morador não encontrado' });
    }

    if (request.user!.papel === 'SINDICO' && morador.apartamento.bloco.condominioId !== request.user!.condominioId) {
      return reply.status(403).send({ message: 'Sem permissão' });
    }

    await db.update(moradores).set({ ativo: false }).where(eq(moradores.id, id));

    return reply.send({ message: 'Morador desativado com sucesso' });
  });

  // GET /moradores/me/encomendas - Minhas encomendas (para morador logado)
  app.get('/me/encomendas', {
    schema: {
      querystring: z.object({
        status: z.string().transform(value => value.split(',')).pipe(z.array(z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']))).optional(),
        page: z.coerce.number().int().positive().default(1),
        limit: z.coerce.number().int().positive().max(50).default(20),
      }),
      response: {
        200: z.object({
          items: z.array(z.object({
            id: z.string().uuid(),
            codigoRastreamento: z.string().nullable(),
            quantidadeVolumes: z.number(),
            status: z.enum(['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA']),
            recebidoEm: z.string().datetime(),
            notificadoEm: z.string().datetime().nullable(),
            retiradoEm: z.string().datetime().nullable(),
            assinaturaDigital: z.string().nullable(),
            bloco: z.object({ identificador: z.string() }),
            apartamento: z.object({ numero: z.string() }),
          })),
          total: z.number(),
          page: z.number(),
          limit: z.number(),
          totalPages: z.number(),
        }),
      },
    },
  }, async (request: any, reply: any) => {
    // Se for morador, buscar pelo seu ID
    // Se for porteiro/síndico, pode filtrar por moradorId na query
    if (request.user.papel !== 'MORADOR') return reply.status(403).send({ message: 'Acesso exclusivo para moradores' });
    const moradorId = await residentIdFor(request.user);
    if (!moradorId) return reply.status(403).send({ message: 'Cadastro de morador não vinculado à conta' });

    // Buscar encomendas do morador
    const resultado = await encomendaService.listar({
      moradorId,
      condominioId: request.user.condominioId,
      includeSignature: true,
      status: request.query.status as any,
      page: request.query.page,
      limit: request.query.limit,
    });

    return reply.send({
      ...resultado,
      items: resultado.items.map((item) => ({
        ...item,
        recebidoEm: item.recebidoEm ? item.recebidoEm.toISOString() : new Date().toISOString(),
        notificadoEm: item.notificadoEm ? item.notificadoEm.toISOString() : null,
        retiradoEm: item.retiradoEm ? item.retiradoEm.toISOString() : null,
      })),
    });
  });
};
