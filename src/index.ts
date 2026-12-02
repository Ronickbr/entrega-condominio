import 'dotenv/config';
import Fastify, { type FastifyError } from 'fastify';
import { serializerCompiler, validatorCompiler, jsonSchemaTransform } from 'fastify-type-provider-zod';
import fastifyCors from '@fastify/cors';
import fastifyCookie from '@fastify/cookie';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { authRoutes } from './routes/auth';
import { encomendasRoutes } from './routes/encomendas';
import { moradoresRoutes } from './routes/moradores';
import { blocosRoutes } from './routes/blocos';
import { db } from './db/client';
import { sql } from 'drizzle-orm';

if (!process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET deve estar configurado; em produção, use pelo menos 32 caracteres.');
}

const app = Fastify({
  logger: {
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    serializers: { req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url?.split('?')[0] }) },
  },
});

// Type provider Zod
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);
app.register(fastifyCookie);
app.addHook('onRequest', async (request, reply) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  const origin = request.headers.origin;
  const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
  if ((origin && origin !== allowedOrigin) || (!origin && request.headers.cookie)) return reply.status(403).send({ message: 'Origem não autorizada' });
});
app.addHook('onSend', async (_request, reply, payload) => {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'DENY');
  reply.header('Referrer-Policy', 'no-referrer');
  reply.header('Cache-Control', 'no-store');
  return payload;
});

// CORS
app.register(fastifyCors, {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
});

// Swagger/OpenAPI
app.register(fastifySwagger, {
  openapi: {
    info: {
      title: 'Condomínio Encomendas API',
      description: 'API para gerenciamento de encomendas em condomínios',
      version: '1.0.0',
    },
    components: {
      securitySchemes: {
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'condominio_session' },
      },
    },
    security: [{ cookieAuth: [] }],
  },
  transform: jsonSchemaTransform,
});

app.register(fastifySwaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: true,
  },
});

// Health check
app.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// Rotas
app.register(authRoutes, { prefix: '/auth' });
app.register(encomendasRoutes, { prefix: '/encomendas' });
app.register(moradoresRoutes, { prefix: '/moradores' });
app.register(blocosRoutes, { prefix: '/blocos' });

// Error handler global
app.setErrorHandler(async (error, request, reply) => {
  const failure = error instanceof Error ? error as FastifyError : undefined;
  request.log.error({ errorName: failure?.name, errorCode: failure?.code, statusCode: failure?.statusCode }, 'Falha ao processar requisição');

  if (failure?.validation) {
    return reply.status(400).send({
      message: 'Erro de validação',
      errors: failure.validation,
    });
  }

  if (failure?.statusCode && failure.statusCode >= 400 && failure.statusCode < 500) {
    return reply.status(failure.statusCode).send({ message: failure.statusCode === 429 ? 'Muitas tentativas. Tente novamente mais tarde.' : 'Requisição inválida' });
  }

  return reply.status(500).send({
    message: 'Erro interno do servidor',
  });
});

// 404 handler
app.setNotFoundHandler(async (request, reply) => {
  return reply.status(404).send({ message: 'Rota não encontrada' });
});

// Start server
const start = async () => {
  try {
    // Fail before listening if the coordinated security migration is missing.
    await db.execute(sql`SELECT token_hash, usuario_id, senha_versao, expira_em FROM sessoes LIMIT 0`);
    await db.execute(sql`SELECT morador_id FROM usuarios LIMIT 0`);
    await db.execute(sql`SELECT chave, tentativas, expira_em FROM limites_requisicoes LIMIT 0`);
    const port = Number(process.env.PORT) || 3000;
    const host = process.env.HOST || '0.0.0.0';

    await app.listen({ port, host });
    app.log.info(`Server running on http://${host}:${port}`);
    app.log.info(`Documentation available at http://${host}:${port}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();

export { app };
