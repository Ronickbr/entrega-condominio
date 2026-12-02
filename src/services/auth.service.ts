import bcrypt from 'bcryptjs';
import { db } from '../db/client';
import { usuarios } from '../db/schema';
import { eq } from 'drizzle-orm';
import { UsuarioPapel } from '../types/enums';
import { createHmac } from 'node:crypto';

export interface LoginDTO {
  email: string;
  senha: string;
}

export interface RegistrarUsuarioDTO {
  condominioId?: string;
  email: string;
  senha: string;
  nomeCompleto: string;
  papel: UsuarioPapel;
  moradorId?: string;
}

export interface TokenPayload {
  sub: string; // user id
  email: string;
  papel: UsuarioPapel;
  condominioId?: string;
  sessionVersion?: string;
  moradorId?: string;
}

export function sessionVersion(senhaHash: string, secret: string): string {
  return createHmac('sha256', secret).update(senhaHash).digest('base64url');
}

export class InvalidCredentialsError extends Error {}
const dummyPasswordHash = bcrypt.hashSync('invalid-account-placeholder', 10);

export class AuthService {
  private readonly SALT_ROUNDS = 10;

  // Hash da senha
  async hashSenha(senha: string): Promise<string> {
    return bcrypt.hash(senha, this.SALT_ROUNDS);
  }

  // Verificar senha
  async verificarSenha(senha: string, hash: string): Promise<boolean> {
    return bcrypt.compare(senha, hash);
  }

  // Login
  async login(data: LoginDTO) {
    const usuario = await db.query.usuarios.findFirst({
      where: eq(usuarios.email, data.email),
    });

    if (!usuario || !usuario.ativo) {
      await this.verificarSenha(data.senha, dummyPasswordHash);
      throw new InvalidCredentialsError('Credenciais inválidas');
    }

    const senhaValida = await this.verificarSenha(data.senha, usuario.senhaHash);
    if (!senhaValida) {
      throw new InvalidCredentialsError('Credenciais inválidas');
    }

    // Atualizar último login
    await db.update(usuarios)
      .set({ ultimoLogin: new Date() })
      .where(eq(usuarios.id, usuario.id));

    const payload: TokenPayload = {
      sub: usuario.id,
      email: usuario.email,
      papel: usuario.papel as UsuarioPapel,
      condominioId: usuario.condominioId || undefined,
    };

    return { usuario, payload };
  }

  // Registrar novo usuário (apenas admin/síndico)
  async registrar(data: RegistrarUsuarioDTO, solicitantePapel: UsuarioPapel) {
    // Verificar permissões
    if (!['ADMIN', 'SINDICO'].includes(solicitantePapel)) {
      throw new Error('Sem permissão para criar usuários');
    }

    if (solicitantePapel === 'SINDICO' && data.papel === 'ADMIN') throw new Error('Sem permissão para criar administradores');

    // Verificar se email já existe
    const existente = await db.query.usuarios.findFirst({
      where: eq(usuarios.email, data.email),
    });

    if (existente) {
      throw new Error('Email já cadastrado');
    }

    const senhaHash = await this.hashSenha(data.senha);

    const [usuario] = await db.insert(usuarios).values({
      condominioId: data.condominioId,
      email: data.email,
      senhaHash,
      nomeCompleto: data.nomeCompleto,
      papel: data.papel,
      moradorId: data.moradorId,
    }).returning();

    return usuario;
  }

  // Buscar usuário por ID
  async buscarPorId(id: string) {
    return db.query.usuarios.findFirst({
      where: eq(usuarios.id, id),
    });
  }

  async buscarAutenticacao(id: string) {
    return db.query.usuarios.findFirst({
      where: eq(usuarios.id, id),
      columns: { id: true, email: true, papel: true, condominioId: true, ativo: true, senhaHash: true },
    });
  }

  // Listar usuários do condomínio
  async listarPorCondominio(condominioId: string) {
    return db.query.usuarios.findMany({
      where: eq(usuarios.condominioId, condominioId),
      orderBy: (usuarios, { asc }) => [asc(usuarios.nomeCompleto)],
    });
  }

  // Atualizar usuário
  async atualizar(id: string, data: Partial<RegistrarUsuarioDTO>, solicitantePapel: UsuarioPapel) {
    const usuario = await this.buscarPorId(id);
    if (!usuario) throw new Error('Usuário não encontrado');

    // Verificar permissões
    if (solicitantePapel === 'SINDICO' && usuario.condominioId !== data.condominioId) {
      throw new Error('Sem permissão');
    }

    const updateData: Partial<typeof usuarios.$inferInsert> = {};

    if (data.nomeCompleto) updateData.nomeCompleto = data.nomeCompleto;
    if (data.papel) updateData.papel = data.papel;
    if (data.senha) updateData.senhaHash = await this.hashSenha(data.senha);
    if (data.condominioId && solicitantePapel === 'ADMIN') updateData.condominioId = data.condominioId;

    const [atualizado] = await db.update(usuarios)
      .set(updateData)
      .where(eq(usuarios.id, id))
      .returning();

    return atualizado;
  }

  // Desativar usuário
  async desativar(id: string) {
    const [usuario] = await db.update(usuarios)
      .set({ ativo: false })
      .where(eq(usuarios.id, id))
      .returning();

    return usuario;
  }
}

export const authService = new AuthService();
