import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db } from '../db/client';
import { blocos, apartamentos, condominios } from '../db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import { authMiddleware, requirePapel } from '../middleware/auth';
import { condominiumFor } from '../middleware/access';

const criarBlocoSchema = z.object({
  condominioId: z.string().uuid().optional(),
  identificador: z.string().min(1).max(50),
  descricao: z.string().optional(),
});

const criarApartamentoSchema = z.object({
  blocoId: z.string().uuid(),
  numero: z.string().min(1).max(20),
  andar: z.number().int().optional(),
});

export const blocosRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('preHandler', authMiddleware);

  // GET /blocos - Listar blocos do condomínio
  app.get('/', {
    schema: {
      querystring: z.object({
        condominioId: z.string().uuid().optional(),
      }),
      response: {
        200: z.array(z.object({
          id: z.string().uuid(),
          identificador: z.string(),
          descricao: z.string().nullable(),
          condominioId: z.string().uuid(),
        })),
      },
    },
  }, async (request: any, reply: any) => {
    const { condominioId } = request.query;
    const targetCondominioId = condominiumFor(request.user, condominioId);
    if (!targetCondominioId) return reply.status(400).send({ message: 'Condomínio é obrigatório' });

    const items = await db.query.blocos.findMany({
      where: eq(blocos.condominioId, targetCondominioId),
      orderBy: (blocos, { asc }) => [asc(blocos.identificador)],
    });

    return reply.send(items);
  });

  // GET /blocos/:id/apartamentos - Apartamentos de um bloco
  app.get('/:id/apartamentos', {
    schema: {
      params: z.object({ id: z.string().uuid() }),
      response: {
        200: z.array(z.object({
          id: z.string().uuid(),
          numero: z.string(),
          andar: z.number().nullable(),
          blocoId: z.string().uuid(),
        })),
        403: z.object({ message: z.string() }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const { id } = request.params;

    const bloco = await db.query.blocos.findFirst({
      where: eq(blocos.id, id),
    });

    if (!bloco) {
      return reply.status(404).send({ message: 'Bloco não encontrado' });
    }

    if (request.user!.papel !== 'ADMIN' && bloco.condominioId !== request.user!.condominioId) {
      return reply.status(403).send({ message: 'Sem permissão' });
    }

    const items = await db.query.apartamentos.findMany({
      where: eq(apartamentos.blocoId, id),
      orderBy: (apartamentos, { asc }) => [asc(apartamentos.numero)],
    });

    return reply.send(items);
  });

  // POST /blocos - Criar bloco (apenas ADMIN/SINDICO)
  app.post('/', {
    preHandler: requirePapel('ADMIN', 'SINDICO'),
    schema: {
      body: criarBlocoSchema,
      response: {
        201: z.object({
          id: z.string().uuid(),
          identificador: z.string(),
          descricao: z.string().nullable(),
          condominioId: z.string().uuid(),
        }),
        400: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const data = request.body;
    const condominioId = request.user!.papel === 'SINDICO'
      ? request.user!.condominioId!
      : data.condominioId!;

    if (!condominioId) {
      return reply.status(400).send({ message: 'Condomínio é obrigatório' });
    }

    const [bloco] = await db.insert(blocos).values({
      condominioId,
      identificador: data.identificador,
      descricao: data.descricao,
    }).returning();

    return reply.status(201).send(bloco);
  });

  // GET /apartamentos - Listar todos os apartamentos (para seleção)
  app.get('/apartamentos/todos', {
    schema: {
      querystring: z.object({
        condominioId: z.string().uuid().optional(),
      }),
      response: {
        200: z.array(z.object({
          id: z.string().uuid(),
          numero: z.string(),
          andar: z.number().nullable(),
          bloco: z.object({
            id: z.string().uuid(),
            identificador: z.string(),
            condominio: z.object({ nome: z.string() }),
          }),
        })),
      },
    },
  }, async (request: any, reply: any) => {
    const { condominioId } = request.query;
    const targetCondominioId = condominiumFor(request.user, condominioId);
    if (!targetCondominioId) return reply.status(400).send({ message: 'Condomínio é obrigatório' });

    const result = await db.query.apartamentos.findMany({
      where: inArray(apartamentos.blocoId, db.select({ id: blocos.id }).from(blocos).where(eq(blocos.condominioId, targetCondominioId))),
      columns: { id: true, numero: true, andar: true, blocoId: true },
      with: { bloco: { columns: { id: true, identificador: true, condominioId: true }, with: { condominio: { columns: { nome: true } } } } },
    });

    return reply.send(result);
  });

  // POST /apartamentos - Criar apartamento (apenas ADMIN/SINDICO)
  app.post('/apartamentos', {
    preHandler: requirePapel('ADMIN', 'SINDICO'),
    schema: {
      body: criarApartamentoSchema,
      response: {
        201: z.object({
          id: z.string().uuid(),
          numero: z.string(),
          andar: z.number().nullable(),
          blocoId: z.string().uuid(),
        }),
        400: z.object({ message: z.string() }),
        403: z.object({ message: z.string() }),
      },
    },
  }, async (request: any, reply: any) => {
    const data = request.body;

    const bloco = await db.query.blocos.findFirst({
      where: eq(blocos.id, data.blocoId),
    });

    if (!bloco) {
      return reply.status(400).send({ message: 'Bloco não encontrado' });
    }

    if (request.user!.papel === 'SINDICO' && bloco.condominioId !== request.user!.condominioId) {
      return reply.status(403).send({ message: 'Sem permissão' });
    }

    const [apartamento] = await db.insert(apartamentos).values({
      blocoId: data.blocoId,
      numero: data.numero,
      andar: data.andar,
    }).returning();

    return reply.status(201).send(apartamento);
  });
};
