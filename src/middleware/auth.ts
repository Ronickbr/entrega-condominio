import { FastifyRequest, FastifyReply } from 'fastify';
import { findSession, SESSION_COOKIE } from '../services/session.service';
import { TokenPayload } from '../services/auth.service';

declare module 'fastify' {
  interface FastifyRequest { user: TokenPayload }
}

export type AuthRequest = FastifyRequest & { user?: TokenPayload };

type _RequestUser = TokenPayload;

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies[SESSION_COOKIE];
  if (!token) return reply.status(401).send({ message: 'Sessão não fornecida' });
  const usuario = await findSession(token);
  if (!usuario) return reply.status(401).send({ message: 'Sessão inválida ou expirada' });
  request.user = { sub: usuario.id, email: usuario.email, papel: usuario.papel as TokenPayload['papel'], condominioId: usuario.condominioId || undefined, moradorId: usuario.moradorId || undefined };
}

export function requirePapel(...papeisPermitidos: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(request as any).user) return reply.status(401).send({ message: 'Não autenticado' });
    if (!papeisPermitidos.includes((request as any).user.papel)) {
      return reply.status(403).send({ message: 'Sem permissão para esta ação' });
    }
  };
}

export function requireCondominio() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(request as any).user?.condominioId) {
      return reply.status(403).send({ message: 'Usuário não associado a um condomínio' });
    }
  };
}
