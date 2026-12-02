import { createHmac } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '../db/client';
import type { FastifyReply, FastifyRequest } from 'fastify';

// The atomic upsert provides a fixed window shared by all API instances.
export async function sharedRateLimit(request: FastifyRequest, reply: FastifyReply) {
  const key = createHmac('sha256', process.env.JWT_SECRET!).update(`${request.routeOptions.url}:${request.ip}`).digest('hex');
  const result = await db.execute(sql`
    INSERT INTO limites_requisicoes (chave, tentativas, expira_em)
    VALUES (${key}, 1, now() + interval '1 minute')
    ON CONFLICT (chave) DO UPDATE SET
      tentativas = CASE WHEN limites_requisicoes.expira_em <= now() THEN 1 ELSE limites_requisicoes.tentativas + 1 END,
      expira_em = CASE WHEN limites_requisicoes.expira_em <= now() THEN now() + interval '1 minute' ELSE limites_requisicoes.expira_em END
    RETURNING tentativas
  `);
  const row = result.rows[0] as { tentativas: number };
  if (Number(row.tentativas) > 10) return reply.header('Retry-After', '60').status(429).send({ message: 'Muitas tentativas. Tente novamente mais tarde.' });
}
