import { and, eq } from 'drizzle-orm';
import { db } from '../db/client';
import { apartamentos, blocos, moradores } from '../db/schema';
import { TokenPayload } from '../services/auth.service';

// An administrator explicitly associates the account with a resident record.
export async function residentIdFor(user: TokenPayload): Promise<string | null> {
  if (!user.condominioId || !user.moradorId) return null;
  const matches = await db.select({ id: moradores.id }).from(moradores)
    .innerJoin(apartamentos, eq(moradores.apartamentoId, apartamentos.id))
    .innerJoin(blocos, eq(apartamentos.blocoId, blocos.id))
    .where(and(eq(moradores.id, user.moradorId), eq(moradores.ativo, true), eq(blocos.condominioId, user.condominioId)))
    .limit(1);
  return matches[0]?.id ?? null;
}

export function condominiumFor(user: TokenPayload, requested?: string): string | undefined {
  return user.papel === 'ADMIN' ? requested || user.condominioId : user.condominioId;
}
