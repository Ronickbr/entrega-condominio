import { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { authService, InvalidCredentialsError } from '../services/auth.service';
import { UsuarioPapel } from '../types/enums';
import { authMiddleware, requirePapel } from '../middleware/auth';
import { db } from '../db/client';
import { usuarios, moradores } from '../db/schema';
import { eq } from 'drizzle-orm';
import { createSession, revokeSession, revokeUserSessions, SESSION_COOKIE, SESSION_SECONDS } from '../services/session.service';
import { sharedRateLimit } from '../middleware/shared-rate-limit';

const loginSchema = z.object({
  email: z.string().email(),
  senha: z.string().min(6).max(256),
});

const registrarUsuarioSchema = z.object({
  condominioId: z.string().uuid().optional(),
  email: z.string().email(),
  senha: z.string().min(8).refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Senha deve ter no máximo 72 bytes'),
  nomeCompleto: z.string().min(2),
  papel: z.enum(['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR']),
  moradorId: z.string().uuid().optional(),
});

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  // POST /auth/login - Login
  app.post('/login', {
    onRequest: sharedRateLimit,
    schema: {
      body: loginSchema,
      response: {
        200: z.object({
          usuario: z.object({
            id: z.string().uuid(),
            email: z.string(),
            nomeCompleto: z.string(),
            papel: z.enum(['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR']),
            condominioId: z.string().uuid().nullable(),
          }),
        }),
        401: z.object({ message: z.string() }),
      },
    },
  }, async (request, reply) => {
    const { email, senha } = request.body;

    try {
      const { usuario } = await authService.login({ email, senha });
      const token = await createSession(usuario.id, usuario.senhaHash);
      reply.setCookie(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: SESSION_SECONDS });

      return reply.send({
        usuario: {
          id: usuario.id,
          email: usuario.email,
          nomeCompleto: usuario.nomeCompleto,
          papel: usuario.papel,
          condominioId: usuario.condominioId,
        },
      });
    } catch (error) {
      if (error instanceof InvalidCredentialsError) return reply.status(401).send({ message: 'Credenciais inválidas' });
      throw error;
    }
  });

  app.post('/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (token) await revokeSession(token);
    reply.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
    return reply.send({ message: 'Sessão encerrada' });
  });

  // POST /auth/register - Registrar usuário (apenas ADMIN/SINDICO)
  app.post('/register', {
    preHandler: [authMiddleware, requirePapel('ADMIN', 'SINDICO')],
    schema: {
      body: registrarUsuarioSchema,
      response: {
        201: z.object({
          id: z.string().uuid(),
          email: z.string(),
          nomeCompleto: z.string(),
          papel: z.enum(['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR']),
          condominioId: z.string().uuid().nullable(),
        }),
        400: z.object({ message: z.string() }),
        403: z.object({ message: z.string() }),
      },
    },
  }, async (request, reply) => {
    const data = request.body;
    const solicitantePapel =  (request as any).user!.papel;
    if (solicitantePapel === 'SINDICO' && data.papel === 'ADMIN') {
      return reply.status(403).send({ message: 'Apenas administradores podem criar administradores' });
    }

    // Se for síndico, força o condomínio dele
    const condominioId = solicitantePapel === 'SINDICO'
      ?  (request as any).user!.condominioId
      : data.condominioId;

    if (!condominioId && solicitantePapel !== 'ADMIN') {
      return reply.status(400).send({ message: 'Condomínio é obrigatório' });
    }

    if (data.papel === 'MORADOR') {
      if (!data.moradorId || !condominioId) return reply.status(400).send({ message: 'Selecione o morador e o condomínio' });
      const resident = await db.query.moradores.findFirst({ where: eq(moradores.id, data.moradorId), with: { apartamento: { with: { bloco: true } } } });
      if (!resident || !resident.ativo || resident.apartamento.bloco.condominioId !== condominioId) return reply.status(400).send({ message: 'Morador inválido para este condomínio' });
      const linked = await db.query.usuarios.findFirst({ where: eq(usuarios.moradorId, data.moradorId), columns: { id: true } });
      if (linked) return reply.status(400).send({ message: 'Morador já possui conta vinculada' });
    } else if (data.moradorId) return reply.status(400).send({ message: 'Vínculo de morador não permitido para este perfil' });

    try {
      const usuario = await authService.registrar(
        { ...data, condominioId },
        solicitantePapel
      );

      return reply.status(201).send(usuario);
    } catch (error) {
      if (error instanceof Error && ['Email já cadastrado', 'Sem permissão para criar usuários', 'Sem permissão para criar administradores'].includes(error.message)) return reply.status(400).send({ message: error.message });
      throw error;
    }
  });

  app.put('/usuarios/:id/morador', {
    preHandler: [authMiddleware, requirePapel('ADMIN', 'SINDICO')],
    schema: {
      params: z.object({ id: z.string().uuid() }),
      body: z.object({ moradorId: z.string().uuid() }),
      response: { 200: z.object({ message: z.string() }), 400: z.object({ message: z.string() }), 403: z.object({ message: z.string() }), 404: z.object({ message: z.string() }) },
    },
  }, async (request, reply) => {
    const actor = (request as any).user;
    const user = await db.query.usuarios.findFirst({ where: eq(usuarios.id, request.params.id) });
    if (!user) return reply.status(404).send({ message: 'Usuário não encontrado' });
    if (user.papel !== 'MORADOR' || !user.condominioId) return reply.status(400).send({ message: 'Usuário não é morador vinculado a um condomínio' });
    if (actor.papel !== 'ADMIN' && actor.condominioId !== user.condominioId) return reply.status(403).send({ message: 'Sem permissão' });
    const resident = await db.query.moradores.findFirst({ where: eq(moradores.id, request.body.moradorId), with: { apartamento: { with: { bloco: true } } } });
    if (!resident || !resident.ativo || resident.apartamento.bloco.condominioId !== user.condominioId) return reply.status(400).send({ message: 'Morador inválido para este condomínio' });
    const linked = await db.query.usuarios.findFirst({ where: eq(usuarios.moradorId, resident.id) });
    if (linked && linked.id !== user.id) return reply.status(400).send({ message: 'Morador já possui conta vinculada' });
    await db.update(usuarios).set({ moradorId: resident.id }).where(eq(usuarios.id, user.id));
    await revokeUserSessions(user.id);
    return reply.send({ message: 'Vínculo atualizado' });
  });

  // GET /auth/me - Perfil do usuário logado
  app.get('/me', {
    preHandler: authMiddleware,
    schema: {
      response: {
        200: z.object({
          id: z.string().uuid(),
          email: z.string(),
          nomeCompleto: z.string(),
          papel: z.enum(['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR']),
          condominioId: z.string().uuid().nullable(),
          ativo: z.boolean(),
        }),
        404: z.object({ message: z.string() }),
      },
    },
  }, async (request, reply) => {
    const usuario = await authService.buscarPorId( (request as any).user!.sub);
    if (!usuario) {
      return reply.status(404).send({ message: 'Usuário não encontrado' });
    }

    return reply.send({
      id: usuario.id,
      email: usuario.email,
      nomeCompleto: usuario.nomeCompleto,
      papel: usuario.papel,
      condominioId: usuario.condominioId,
      ativo: usuario.ativo ?? false,
    });
  });

  app.put('/me', {
    preHandler: authMiddleware,
    schema: {
      body: z.object({ nomeCompleto: z.string().trim().min(2).max(255), email: z.string().email().max(255) }),
      response: { 200: z.object({ id: z.string().uuid(), nomeCompleto: z.string(), email: z.string(), papel: z.enum(['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR']), condominioId: z.string().uuid().nullable(), ativo: z.boolean() }), 403: z.object({ message: z.string() }), 409: z.object({ message: z.string() }) },
    },
  }, async (request, reply) => {
    const userId = (request as any).user.sub;
    const current = (request as any).user;
    if (current.papel === 'MORADOR' && request.body.email !== current.email) return reply.status(403).send({ message: 'Solicite à administração a alteração do email vinculado ao cadastro de morador' });
    const existing = await db.query.usuarios.findFirst({ where: eq(usuarios.email, request.body.email) });
    if (existing && existing.id !== userId) return reply.status(409).send({ message: 'Email já cadastrado' });
    const [user] = await db.update(usuarios).set({ nomeCompleto: request.body.nomeCompleto, email: request.body.email, updatedAt: new Date() }).where(eq(usuarios.id, userId)).returning();
    return reply.send({ ...user, ativo: !!user.ativo });
  });

  app.put('/me/senha', {
    preHandler: authMiddleware,
    onRequest: sharedRateLimit,
    schema: { body: z.object({ senhaAtual: z.string().min(1).max(256), novaSenha: z.string().min(8).refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Senha deve ter no máximo 72 bytes') }), response: { 200: z.object({ message: z.string() }), 400: z.object({ message: z.string() }) } },
  }, async (request, reply) => {
    const user = await authService.buscarPorId((request as any).user.sub);
    if (!user || !(await authService.verificarSenha(request.body.senhaAtual, user.senhaHash))) return reply.status(400).send({ message: 'Senha atual incorreta' });
    const senhaHash = await authService.hashSenha(request.body.novaSenha);
    await db.update(usuarios).set({ senhaHash, updatedAt: new Date() }).where(eq(usuarios.id, user.id));
    await revokeUserSessions(user.id);
    return reply.send({ message: 'Senha alterada' });
  });

  // GET /auth/usuarios - Listar usuários do condomínio (apenas ADMIN/SINDICO)
  app.get('/usuarios', {
    preHandler: [authMiddleware, requirePapel('ADMIN', 'SINDICO')],
    schema: {
      response: {
        200: z.array(z.object({
          id: z.string().uuid(),
          email: z.string(),
          nomeCompleto: z.string(),
          papel: z.enum(['PORTARIA', 'SINDICO', 'ADMIN', 'MORADOR']),
          ativo: z.boolean(),
          ultimoLogin: z.string().nullable(),
        })),
      },
    },
  }, async (request, reply) => {
    const condominioId = (request as any).user!.condominioId!;
    const usuarios = await authService.listarPorCondominio(condominioId);
    return reply.send(
      usuarios.map((u) => ({
        id: u.id,
        email: u.email,
        nomeCompleto: u.nomeCompleto,
        papel: u.papel,
        ativo: u.ativo ?? false,
        ultimoLogin: u.ultimoLogin ? u.ultimoLogin.toISOString() : null,
      }))
    );
  });
};
