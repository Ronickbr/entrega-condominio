import 'dotenv/config';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

async function run() {
  const condominios = await sql`SELECT id FROM condominios LIMIT 1`;
  const c = condominios[0];
  if (!c) throw new Error('Nenhum condomínio encontrado');

  const porteiros = await sql`SELECT id FROM usuarios WHERE papel = 'PORTARIA' LIMIT 1`;
  const porteiroId = porteiros[0]?.id;

  const blocos = await sql`SELECT id FROM blocos WHERE condominio_id = ${c.id} LIMIT 3`;
  const apartamentos = await sql`SELECT a.id, a.bloco_id FROM apartamentos a JOIN blocos b ON a.bloco_id = b.id WHERE b.condominio_id = ${c.id} LIMIT 10`;

  const status = ['RECEBIDA', 'NOTIFICADA', 'RETIRADA', 'DEVOLVIDA', 'EXTRAVIADA'] as const;
  const now = new Date();

  for (let i = 0; i < 12; i++) {
    const apto = apartamentos[i % apartamentos.length];
    const st = status[i % status.length];
    const recebidoEm = st === 'RECEBIDA' || st === 'NOTIFICADA' || st === 'RETIRADA' ? now.toISOString() : null;
    const notificadoEm = st === 'NOTIFICADA' || st === 'RETIRADA' ? now.toISOString() : null;
    const retiradoEm = st === 'RETIRADA' ? now.toISOString() : null;

    await sql`
      INSERT INTO encomendas (
        condominio_id, bloco_id, apartamento_id, morador_id,
        quantidade_volumes, status, dados_etiqueta, observacoes,
        recebido_por, recebido_em, notificado_em, retirado_em,
        codigo_rastreamento, codigo_recebimento, assinatura_digital, created_at
      ) VALUES (
        ${c.id}, ${apto.bloco_id}, ${apto.id}, null,
        ${Math.floor(Math.random() * 3) + 1}, ${st},
        ${JSON.stringify({ transportadora: 'Correios', peso: `${Math.floor(Math.random() * 5) + 1}kg` })},
        ${'Encomenda de teste #' + (i + 1)},
        ${porteiroId}, ${recebidoEm}, ${notificadoEm}, ${retiradoEm},
        ${'TR' + String(100000 + i).padStart(6, '0')}, null, null, now()
      )
    `;
  }
  console.log('✅ 12 encomendas criadas');
}
run().catch(e => { console.error(e.message); process.exit(1); });
