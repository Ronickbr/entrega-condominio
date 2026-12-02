import { createHmac, randomBytes } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/client';
import { sessoes, usuarios } from '../db/schema';
import { sessionVersion } from './auth.service';

export const SESSION_COOKIE = 'condominio_session';
export const SESSION_SECONDS = 24 * 60 * 60;
export function tokenHash(token: string): string {
  return createHmac('sha256', process.env.JWT_SECRET!).update(token).digest('hex');
}
export async function createSession(usuarioId: string, senhaHash: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.insert(sessoes).values({ tokenHash: tokenHash(token), usuarioId, senhaVersao: sessionVersion(senhaHash, process.env.JWT_SECRET!), expiraEm: new Date(Date.now() + SESSION_SECONDS * 1000) });
  return token;
}
export async function findSession(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [result] = await db.select({ id: usuarios.id, email: usuarios.email, papel: usuarios.papel, condominioId: usuarios.condominioId, moradorId: usuarios.moradorId, ativo: usuarios.ativo, senhaHash: usuarios.senhaHash, senhaVersao: sessoes.senhaVersao })
    .from(sessoes).innerJoin(usuarios, eq(sessoes.usuarioId, usuarios.id))
    .where(and(eq(sessoes.tokenHash, tokenHash(token)), gt(sessoes.expiraEm, new Date())))
    .limit(1);
  return result?.ativo && result.senhaVersao === sessionVersion(result.senhaHash, process.env.JWT_SECRET!) ? result : null;
}
export async function revokeSession(token: string) {
  if (/^[A-Za-z0-9_-]{43}$/.test(token)) await db.delete(sessoes).where(eq(sessoes.tokenHash, tokenHash(token)));
}
export async function revokeUserSessions(usuarioId: string) {
  await db.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
}
