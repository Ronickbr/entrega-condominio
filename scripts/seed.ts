import 'dotenv/config';
import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';

const sql = neon(process.env.DATABASE_URL!);

async function seed() {
  console.log('🌱 Iniciando seed de dados de teste...');

  try {
    // Verificar se já existem dados
    const condominiosExistentes = await sql`SELECT count(*) as count FROM condominios`;
    if (Number(condominiosExistentes[0].count) > 0) {
      console.log('⚠️  Dados já existem, pulando seed...');
      return;
    }

    // Hash de senhas
    const senhaPortaria = await bcrypt.hash('portaria123', 10);
    const senhaSindico = await bcrypt.hash('sindico123', 10);
    const senhaAdmin = await bcrypt.hash('admin123', 10);

    // Criar condomínios
    const [condominio1] = await sql`
      INSERT INTO condominios (nome, endereco, telefone, email_contato)
      VALUES ('Residencial Parque das Flores', 'Rua das Flores, 123 - Centro', '(11) 3333-4444', 'contato@parquedasflores.com.br')
      RETURNING id
    `;

    const [condominio2] = await sql`
      INSERT INTO condominios (nome, endereco, telefone, email_contato)
      VALUES ('Condomínio Sol Nascente', 'Av. do Sol, 456 - Jardim Primavera', '(11) 4444-5555', 'admin@solnascente.com.br')
      RETURNING id
    `;

    console.log('✅ Condomínios criados');

    // Criar blocos
    const [bloco1a] = await sql`
      INSERT INTO blocos (condominio_id, identificador, descricao)
      VALUES (${condominio1.id}, 'A', 'Bloco A - Torre Principal')
      RETURNING id
    `;

    const [bloco1b] = await sql`
      INSERT INTO blocos (condominio_id, identificador, descricao)
      VALUES (${condominio1.id}, 'B', 'Bloco B - Torre Lateral')
      RETURNING id
    `;

    const [bloco2a] = await sql`
      INSERT INTO blocos (condominio_id, identificador, descricao)
      VALUES (${condominio2.id}, 'A', 'Bloco A')
      RETURNING id
    `;

    const [bloco2b] = await sql`
      INSERT INTO blocos (condominio_id, identificador, descricao)
      VALUES (${condominio2.id}, 'B', 'Bloco B')
      RETURNING id
    `;

    console.log('✅ Blocos criados');

    // Criar apartamentos
    const aptos1 = await sql`
      INSERT INTO apartamentos (bloco_id, numero, andar)
      VALUES
        (${bloco1a.id}, '101', 1),
        (${bloco1a.id}, '102', 1),
        (${bloco1a.id}, '201', 2),
        (${bloco1a.id}, '202', 2),
        (${bloco1b.id}, '101', 1),
        (${bloco1b.id}, '102', 1),
        (${bloco1b.id}, '201', 2)
      RETURNING id, bloco_id, numero
    `;

    const aptos2 = await sql`
      INSERT INTO apartamentos (bloco_id, numero, andar)
      VALUES
        (${bloco2a.id}, '101', 1),
        (${bloco2a.id}, '201', 2),
        (${bloco2b.id}, '101', 1)
      RETURNING id, bloco_id, numero
    `;

    console.log('✅ Apartamentos criados');

    // Criar moradores
    const moradoresData = [
      { aptoId: aptos1.find(a => a.numero === '101' && a.bloco_id === bloco1a.id)!.id, nome: 'João Silva', email: 'joao.silva@email.com', tel: '(11) 99999-1111', pref: 'PUSH' },
      { aptoId: aptos1.find(a => a.numero === '102' && a.bloco_id === bloco1a.id)!.id, nome: 'Maria Santos', email: 'maria.santos@email.com', tel: '(11) 99999-2222', pref: 'EMAIL' },
      { aptoId: aptos1.find(a => a.numero === '201' && a.bloco_id === bloco1a.id)!.id, nome: 'Pedro Oliveira', email: 'pedro.oliveira@email.com', tel: '(11) 99999-3333', pref: 'SMS' },
      { aptoId: aptos1.find(a => a.numero === '101' && a.bloco_id === bloco1b.id)!.id, nome: 'Ana Costa', email: 'ana.costa@email.com', tel: '(11) 99999-4444', pref: 'PUSH' },
      { aptoId: aptos1.find(a => a.numero === '102' && a.bloco_id === bloco1b.id)!.id, nome: 'Carlos Ferreira', email: 'carlos.ferreira@email.com', tel: '(11) 99999-5555', pref: 'WHATSAPP' },
      { aptoId: aptos2.find(a => a.numero === '101' && a.bloco_id === bloco2a.id)!.id, nome: 'Lucia Pereira', email: 'lucia.pereira@email.com', tel: '(11) 99999-6666', pref: 'EMAIL' },
      { aptoId: aptos2.find(a => a.numero === '201' && a.bloco_id === bloco2a.id)!.id, nome: 'Roberto Alves', email: 'roberto.alves@email.com', tel: '(11) 99999-7777', pref: 'PUSH' },
      { aptoId: aptos2.find(a => a.numero === '101' && a.bloco_id === bloco2b.id)!.id, nome: 'Fernanda Lima', email: 'fernanda.lima@email.com', tel: '(11) 99999-8888', pref: 'SMS' },
    ];

    for (const m of moradoresData) {
      await sql`
        INSERT INTO moradores (apartamento_id, nome_completo, email, telefone, preferencia_notificacao)
        VALUES (${m.aptoId}, ${m.nome}, ${m.email}, ${m.tel}, ${m.pref})
      `;
    }

    console.log('✅ Moradores criados');

    // Criar usuários
    await sql`
      INSERT INTO usuarios (condominio_id, email, senha_hash, nome_completo, papel)
      VALUES
        (${condominio1.id}, 'portaria@parquedasflores.com.br', ${senhaPortaria}, 'Carlos Portaria', 'PORTARIA'),
        (${condominio1.id}, 'sindico@parquedasflores.com.br', ${senhaSindico}, 'Roberto Síndico', 'SINDICO'),
        (${condominio2.id}, 'portaria@solnascente.com.br', ${senhaPortaria}, 'João Portaria', 'PORTARIA'),
        (${condominio2.id}, 'sindico@solnascente.com.br', ${senhaSindico}, 'Maria Síndica', 'SINDICO'),
        (NULL, 'admin@sistema.com', ${senhaAdmin}, 'Admin Sistema', 'ADMIN')
    `;

    console.log('✅ Usuários criados');

    console.log('🎉 Seed concluído com sucesso!');
    console.log('\n📋 Credenciais de teste:');
    console.log('   Portaria: portaria@parquedasflores.com.br / portaria123');
    console.log('   Síndico:  sindico@parquedasflores.com.br / sindico123');
    console.log('   Admin:    admin@sistema.com / admin123');

  } catch (error) {
    console.error('❌ Erro no seed:', error);
    process.exit(1);
  }
}

seed();
