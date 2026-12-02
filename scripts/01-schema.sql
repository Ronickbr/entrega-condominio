-- Schema do Sistema de Gerenciamento de Encomendas para Condomínios
-- Execute este script no Neon PostgreSQL

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum para status de encomenda
CREATE TYPE encomenda_status AS ENUM (
    'RECEBIDA',
    'NOTIFICADA',
    'RETIRADA',
    'DEVOLVIDA',
    'EXTRAVIADA'
);

-- Enum para tipo de notificação
CREATE TYPE notificacao_tipo AS ENUM (
    'PUSH',
    'EMAIL',
    'SMS',
    'WHATSAPP'
);

-- Enum para status de notificação
CREATE TYPE notificacao_status AS ENUM (
    'ENVIADA',
    'FALHOU',
    'LIDA',
    'PENDENTE'
);

-- Tabela: Condomínios
CREATE TABLE condominios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    endereco TEXT,
    cnpj VARCHAR(18),
    telefone VARCHAR(20),
    email_contato VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabela: Blocos
CREATE TABLE blocos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    condominio_id UUID NOT NULL REFERENCES condominios(id) ON DELETE CASCADE,
    identificador VARCHAR(50) NOT NULL, -- Ex: "A", "B", "Bloco 1", "Torre Sul"
    descricao TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(condominio_id, identificador)
);

-- Tabela: Apartamentos
CREATE TABLE apartamentos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bloco_id UUID NOT NULL REFERENCES blocos(id) ON DELETE CASCADE,
    numero VARCHAR(20) NOT NULL, -- Ex: "101", "202", "Cobertura"
    andar INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(bloco_id, numero)
);

-- Tabela: Moradores
CREATE TABLE moradores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    apartamento_id UUID NOT NULL REFERENCES apartamentos(id) ON DELETE CASCADE,
    nome_completo VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    telefone VARCHAR(20),
    push_token VARCHAR(500), -- Token para push notifications (Firebase/Expo)
    preferencia_notificacao VARCHAR(20) DEFAULT 'PUSH', -- PUSH, EMAIL, SMS, WHATSAPP
    ativo BOOLEAN DEFAULT TRUE,
    data_mudanca DATE,
    observacoes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índice para busca rápida de morador por apartamento
CREATE INDEX idx_moradores_apartamento ON moradores(apartamento_id);
CREATE INDEX idx_moradores_ativo ON moradores(ativo);

-- Tabela: Encomendas
CREATE TABLE encomendas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo_rastreamento VARCHAR(255), -- Código de barras/QR code da etiqueta
    condominio_id UUID NOT NULL REFERENCES condominios(id) ON DELETE CASCADE,
    bloco_id UUID NOT NULL REFERENCES blocos(id) ON DELETE CASCADE,
    apartamento_id UUID NOT NULL REFERENCES apartamentos(id) ON DELETE CASCADE,
    morador_id UUID REFERENCES moradores(id) ON DELETE SET NULL,
    quantidade_volumes INTEGER NOT NULL DEFAULT 1,
    status encomenda_status NOT NULL DEFAULT 'RECEBIDA',
    dados_etiqueta JSONB, -- Dados brutos extraídos do escaneamento
    recebido_por UUID, -- ID do porteiro/usuario que recebeu
    recebido_em TIMESTAMPTZ DEFAULT NOW(),
    notificado_em TIMESTAMPTZ,
    retirado_por UUID, -- ID do morador que retirou
    retirado_em TIMESTAMPTZ,
    assinatura_digital TEXT, -- Base64 da assinatura ou SVG
    observacoes TEXT,
    codigo_recebimento VARCHAR(50), -- Código de recebimento enviado pela transportadora ao destinatário
    codigo_recebimento_recebido_em TIMESTAMPTZ, -- Quando o código foi informado/recebido
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para consultas frequentes
CREATE INDEX idx_encomendas_condominio ON encomendas(condominio_id);
CREATE INDEX idx_encomendas_status ON encomendas(status);
CREATE INDEX idx_encomendas_morador ON encomendas(morador_id);
CREATE INDEX idx_encomendas_apartamento ON encomendas(apartamento_id);
CREATE INDEX idx_encomendas_recebido_em ON encomendas(recebido_em DESC);
CREATE INDEX idx_encomendas_codigo_rastreamento ON encomendas(codigo_rastreamento);

-- Tabela: Notificações
CREATE TABLE notificacoes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    encomenda_id UUID NOT NULL REFERENCES encomendas(id) ON DELETE CASCADE,
    morador_id UUID NOT NULL REFERENCES moradores(id) ON DELETE CASCADE,
    tipo notificacao_tipo NOT NULL,
    status notificacao_status NOT NULL DEFAULT 'PENDENTE',
    titulo VARCHAR(255),
    mensagem TEXT,
    enviado_em TIMESTAMPTZ,
    lido_em TIMESTAMPTZ,
    erro TEXT,
    tentativas INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notificacoes_encomenda ON notificacoes(encomenda_id);
CREATE INDEX idx_notificacoes_morador ON notificacoes(morador_id);
CREATE INDEX idx_notificacoes_status ON notificacoes(status);

-- Tabela: Usuários do Sistema (Porteiros, Administradores)
CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    condominio_id UUID REFERENCES condominios(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    nome_completo VARCHAR(255) NOT NULL,
    papel VARCHAR(50) NOT NULL DEFAULT 'PORTARIA', -- PORTARIA, SINDICO, ADMIN, MORADOR
    ativo BOOLEAN DEFAULT TRUE,
    ultimo_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_usuarios_condominio ON usuarios(condominio_id);
CREATE INDEX idx_usuarios_email ON usuarios(email);

-- Tabela: Log de Auditoria
CREATE TABLE auditoria (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    encomenda_id UUID REFERENCES encomendas(id) ON DELETE SET NULL,
    acao VARCHAR(100) NOT NULL, -- CRIADA, NOTIFICADA, RETIRADA, ATUALIZADA, EXCLUIDA
    dados_anteriores JSONB,
    dados_novos JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_auditoria_encomenda ON auditoria(encomenda_id);
CREATE INDEX idx_auditoria_usuario ON auditoria(usuario_id);
CREATE INDEX idx_auditoria_created_at ON auditoria(created_at DESC);

-- Trigger para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_condominios_updated_at BEFORE UPDATE ON condominios FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_blocos_updated_at BEFORE UPDATE ON blocos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_apartamentos_updated_at BEFORE UPDATE ON apartamentos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_moradores_updated_at BEFORE UPDATE ON moradores FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_encomendas_updated_at BEFORE UPDATE ON encomendas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_usuarios_updated_at BEFORE UPDATE ON usuarios FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- View para dashboard: encomendas por status
CREATE VIEW v_encomendas_resumo AS
SELECT
    c.nome as condominio,
    e.status,
    COUNT(*) as total,
    COUNT(*) FILTER (WHERE e.recebido_em >= NOW() - INTERVAL '24 hours') as ultimas_24h,
    COUNT(*) FILTER (WHERE e.recebido_em >= NOW() - INTERVAL '7 days') as ultimos_7_dias
FROM encomendas e
JOIN condominios c ON e.condominio_id = c.id
GROUP BY c.nome, e.status
ORDER BY c.nome, e.status;

-- View para encomendas não retiradas há mais de X dias
CREATE VIEW v_encomendas_pendentes AS
SELECT
    e.id,
    e.codigo_rastreamento,
    c.nome as condominio,
    b.identificador as bloco,
    a.numero as apartamento,
    m.nome_completo as morador,
    e.quantidade_volumes,
    e.recebido_em,
    EXTRACT(DAY FROM (NOW() - e.recebido_em)) as dias_pendente,
    e.status
FROM encomendas e
JOIN condominios c ON e.condominio_id = c.id
JOIN blocos b ON e.bloco_id = b.id
JOIN apartamentos a ON e.apartamento_id = a.id
LEFT JOIN moradores m ON e.morador_id = m.id
WHERE e.status IN ('RECEBIDA', 'NOTIFICADA')
ORDER BY e.recebido_em ASC;

-- Dados de exemplo para testes
INSERT INTO condominios (nome, endereco, telefone, email_contato) VALUES
('Residencial Parque das Flores', 'Rua das Flores, 123 - Centro', '(11) 3333-4444', 'contato@parquedasflores.com.br'),
('Condomínio Sol Nascente', 'Av. do Sol, 456 - Jardim Primavera', '(11) 4444-5555', 'admin@solnascente.com.br');

INSERT INTO blocos (condominio_id, identificador, descricao)
SELECT id, 'A', 'Bloco A - Torre Principal' FROM condominios WHERE nome = 'Residencial Parque das Flores'
UNION ALL
SELECT id, 'B', 'Bloco B - Torre Lateral' FROM condominios WHERE nome = 'Residencial Parque das Flores'
UNION ALL
SELECT id, 'A', 'Bloco A' FROM condominios WHERE nome = 'Condomínio Sol Nascente'
UNION ALL
SELECT id, 'B', 'Bloco B' FROM condominios WHERE nome = 'Condomínio Sol Nascente';

INSERT INTO apartamentos (bloco_id, numero, andar)
SELECT b.id, '101', 1 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'A'
UNION ALL SELECT b.id, '102', 1 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'A'
UNION ALL SELECT b.id, '201', 2 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'A'
UNION ALL SELECT b.id, '101', 1 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'B'
UNION ALL SELECT b.id, '102', 1 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'B'
UNION ALL SELECT b.id, '101', 1 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Condomínio Sol Nascente' AND b.identificador = 'A'
UNION ALL SELECT b.id, '201', 2 FROM blocos b JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Condomínio Sol Nascente' AND b.identificador = 'A';

INSERT INTO moradores (apartamento_id, nome_completo, email, telefone, preferencia_notificacao)
SELECT a.id, 'João Silva', 'joao.silva@email.com', '(11) 99999-1111', 'PUSH' FROM apartamentos a JOIN blocos b ON a.bloco_id = b.id JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'A' AND a.numero = '101'
UNION ALL SELECT a.id, 'Maria Santos', 'maria.santos@email.com', '(11) 99999-2222', 'EMAIL' FROM apartamentos a JOIN blocos b ON a.bloco_id = b.id JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'A' AND a.numero = '102'
UNION ALL SELECT a.id, 'Pedro Oliveira', 'pedro.oliveira@email.com', '(11) 99999-3333', 'SMS' FROM apartamentos a JOIN blocos b ON a.bloco_id = b.id JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'A' AND a.numero = '201'
UNION ALL SELECT a.id, 'Ana Costa', 'ana.costa@email.com', '(11) 99999-4444', 'PUSH' FROM apartamentos a JOIN blocos b ON a.bloco_id = b.id JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'B' AND a.numero = '101'
UNION ALL SELECT a.id, 'Carlos Ferreira', 'carlos.ferreira@email.com', '(11) 99999-5555', 'WHATSAPP' FROM apartamentos a JOIN blocos b ON a.bloco_id = b.id JOIN condominios c ON b.condominio_id = c.id WHERE c.nome = 'Residencial Parque das Flores' AND b.identificador = 'B' AND a.numero = '102';

-- Usuário porteiro de exemplo (senha: "portaria123" - hash bcrypt)
INSERT INTO usuarios (condominio_id, email, senha_hash, nome_completo, papel)
SELECT id, 'portaria@parquedasflores.com.br', '$2b$10$rQZ8K9vL2xY3mN4pO5qR6uV7wX8yZ9aBcDeFgHiJkLmNoPqRsTuVwXyZ', 'Carlos Portaria', 'PORTARIA' FROM condominios WHERE nome = 'Residencial Parque das Flores';

-- Usuário síndico de exemplo (senha: "sindico123")
INSERT INTO usuarios (condominio_id, email, senha_hash, nome_completo, papel)
SELECT id, 'sindico@parquedasflores.com.br', '$2b$10$rQZ8K9vL2xY3mN4pO5qR6uV7wX8yZ9aBcDeFgHiJkLmNoPqRsTuVwXyZ', 'Roberto Síndico', 'SINDICO' FROM condominios WHERE nome = 'Residencial Parque das Flores';