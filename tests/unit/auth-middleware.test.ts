import { describe, expect, it, vi, beforeEach } from 'vitest';
vi.mock('../../src/services/session.service', () => ({ findSession: vi.fn(), SESSION_COOKIE: 'condominio_session' }));
import { findSession } from '../../src/services/session.service';
import { authMiddleware, requirePapel } from '../../src/middleware/auth';
const reply = () => ({ statusCode: 200, body: undefined as unknown, status(code: number) { this.statusCode = code; return this; }, send(body: unknown) { this.body = body; return this; } });
describe('autenticação e autorização', () => {
  beforeEach(() => vi.resetAllMocks());
  it('exige cookie de sessão', async () => {
    const res = reply(); await authMiddleware({ cookies: {} } as any, res as any); expect(res.statusCode).toBe(401);
  });
  it('rejeita sessão revogada ou expirada', async () => {
    vi.mocked(findSession).mockResolvedValue(null);
    const res = reply(); await authMiddleware({ cookies: { condominio_session: 'revogada' } } as any, res as any); expect(res.statusCode).toBe(401);
  });
  it('usa papel atual e impede acesso elevado', async () => {
    vi.mocked(findSession).mockResolvedValue({ id: 'user', ativo: true, papel: 'PORTARIA', email: 'a@example.com', condominioId: 'condo', moradorId: null } as any);
    const req: any = { cookies: { condominio_session: 'valida' } }; const res = reply();
    await authMiddleware(req, res as any); expect(req.user.papel).toBe('PORTARIA');
    await requirePapel('ADMIN')(req, res as any); expect(res.statusCode).toBe(403);
  });
});
