# Especificação do Sistema de Gerenciamento de Encomendas para Condomínios

## Visão Geral
Sistema para gerenciar o recebimento, notificação e entrega de encomendas em condomínios residenciais.

## Requisitos Funcionais

### 1. Recebimento de Encomendas (Portaria)
- Porteiro registra encomendas que chegam na portaria
- Registro de quantidade de volumes
- Escaneamento de etiquetas (código de barras/QR code) para extrair:
  - Nome do destinatário
  - Apartamento
  - Bloco
- Status inicial: "RECEBIDA"

### 2. Notificação ao Morador
- Ao registrar a encomenda, envio automático de notificação
- Canais: push notification, email, SMS (configurável)
- Notificação informa: "Há uma encomenda para retirada na portaria"

### 3. Retirada da Encomenda
- Morador vai à portaria retirar
- Porteiro confirma retirada no sistema
- Registro de:
  - Assinatura digital do morador
  - Data e hora da retirada
- Status final: "RETIRADA"

### 4. Consultas e Relatórios
- Listar encomendas por status
- Histórico por morador
- Relatório de encomendas não retiradas
- Dashboard para síndico/administradora

## Entidades do Banco de Dados

### Condominio
- id (UUID)
- nome
- endereco
- created_at

### Bloco
- id (UUID)
- condominio_id (FK)
- nome/identificador (ex: "A", "B", "Bloco 1")
- created_at

### Apartamento
- id (UUID)
- bloco_id (FK)
- numero (ex: "101", "202")
- created_at

### Morador
- id (UUID)
- apartamento_id (FK)
- nome_completo
- email
- telefone
- push_token (para notificações push)
- ativo (boolean)
- created_at

### Encomenda
- id (UUID)
- codigo_rastreamento (código de barras/QR code escaneado)
- condominio_id (FK)
- bloco_id (FK)
- apartamento_id (FK)
- morador_id (FK, nullable - se não encontrar morador cadastrado)
- quantidade_volumes (integer)
- status (ENUM: RECEBIDA, NOTIFICADA, RETIRADA, DEVOLVIDA)
- dados_etiqueta (JSON - dados brutos do escaneamento)
- recebido_por (porteiro user_id)
- recebido_em (timestamp)
- notificado_em (timestamp, nullable)
- retirado_por (morador user_id, nullable)
- retirado_em (timestamp, nullable)
- assinatura_digital (text/base64, nullable)
- observacoes (text, nullable)
- created_at
- updated_at

### Notificacao
- id (UUID)
- encomenda_id (FK)
- morador_id (FK)
- tipo (ENUM: PUSH, EMAIL, SMS)
- status (ENUM: ENVIADA, FALHOU, LIDA)
- enviado_em (timestamp)
- lido_em (timestamp, nullable)
- erro (text, nullable)

## APIs Necessárias

### Portaria (Porteiro)
- POST /api/encomendas - Registrar nova encomenda
- POST /api/encomendas/scan - Escanear etiqueta (processa código de barras)
- GET /api/encomendas - Listar encomendas (filtros: status, data, bloco, apto)
- PUT /api/encomendas/:id/retirada - Registrar retirada com assinatura
- GET /api/encomendas/:id - Detalhes da encomenda

### Morador
- GET /api/morador/encomendas - Minhas encomendas pendentes
- GET /api/morador/encomendas/historico - Histórico de retiradas
- PUT /api/morador/perfil - Atualizar dados de contato

### Admin/Síndico
- GET /api/admin/dashboard - Resumo geral
- GET /api/admin/relatorios/nao-retiradas - Encomendas não retiradas há X dias
- CRUD de moradores, blocos, apartamentos

## Tecnologias Sugeridas
- **Banco**: Neon PostgreSQL (branching, serverless)
- **Backend**: Node.js + TypeScript + Fastify/Express
- **Auth**: Neon Auth (Managed Better Auth) ou JWT simples
- **Notificações**: Firebase Push / SendGrid Email / Twilio SMS
- **Frontend**: React + Vite (PWA para portaria e morador)
- **Deploy**: Vercel/Netlify (frontend) + Neon Functions ou Railway/Render (backend)

## Fluxo Principal

```
1. Encomenda chega na portaria
       ↓
2. Porteiro abre app → "Nova Encomenda"
       ↓
3. Escaneia código de barras da etiqueta
       ↓
4. Sistema extrai: nome, apto, bloco
       ↓
5. Porteiro confirma quantidade de volumes
       ↓
6. Sistema salva → Status: RECEBIDA
       ↓
7. Sistema busca morador cadastrado (apto + bloco)
       ↓
8. Envia notificação (push/email/SMS)
       ↓
9. Status: NOTIFICADA
       ↓
10. Morador vai à portaria
       ↓
11. Porteiro localiza encomenda → "Confirmar Retirada"
       ↓
12. Morador assina na tela (canvas/assinatura digital)
       ↓
13. Sistema salva assinatura + data/hora → Status: RETIRADA
       ↓
14. Fim do ciclo
```

## Critérios de Aceite
- [ ] Porteiro consegue registrar encomenda em < 30 segundos
- [ ] Escaneamento de código de barras funciona (câmera ou input manual)
- [ ] Notificação chega ao morador em < 5 segundos
- [ ] Retirada registrada com assinatura válida
- [ ] Histórico completo auditável
- [ ] Funciona offline (portaria) com sync posterior
- [ ] PWA instalável no celular do porteiro