<div align="center">

# 📦 Condomínio Encomendas — Sistema de Portaria

**Plataforma PWA completa para recebimento, notificação multicanal e entrega de encomendas com assinatura digital em condomínios residenciais.**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?style=for-the-badge&logo=fastify&logoColor=white)](https://fastify.dev/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Neon PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-00E599?style=for-the-badge&logo=postgresql&logoColor=black)](https://neon.tech/)
[![PWA](https://img.shields.io/badge/PWA-Enabled-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

[Funcionalidades](#-funcionalidades) •
[Arquitetura](#-arquitetura) •
[Tecnologias](#-tecnologias) •
[Instalação](#-instalação-e-execução) •
[API](#-api-endpoints) •
[Testes](#-testes)

</div>

---

## 📋 Sobre o Projeto

O **Condomínio Encomendas** é uma aplicação web progressiva (PWA) projetada para otimizar o fluxo diário da portaria de condomínios residenciais. A interface prioriza **legibilidade, acessibilidade (WCAG AA)** e **velocidade operacional** em tablets, celulares e desktops, com suporte a modo escuro.

---

## ✨ Funcionalidades

### 🛎️ Portaria (Porteiro)
- **Registro ágil de encomendas** com controle de quantidade de volumes.
- **Leitura de etiquetas via câmera** (código de barras e QR code com `html5-qrcode`).
- **Extração automática** de bloco e apartamento a partir da etiqueta.
- **Notificação automática** ao morador no momento do recebimento.
- **Confirmação de retirada** com assinatura digital diretamente na tela (canvas).
- **PWA instalável** com suporte offline e sincronização posterior.

### 🏠 Morador
- **Notificações multicanal** (Push, E-mail, SMS e WhatsApp).
- **Painel de encomendas pendentes** e histórico completo de retiradas.
- **Autoatendimento** para atualização de dados de contato e preferências.

### 📊 Síndico / Administrador
- **Dashboard gerencial** com resumo em tempo real por status.
- **Relatório de encomendas pendentes** (não retiradas).
- **Gestão completa** de blocos, apartamentos, moradores e usuários.
- **Trilha de auditoria** registrando todas as ações sensíveis e sessões.

---

## 🔄 Fluxo Principal

```text
1. Encomenda chega na portaria
       ↓
2. Porteiro abre o app → "Registrar encomenda"
       ↓
3. Escaneia código de barras/QR da etiqueta (ou informa manualmente)
       ↓
4. Sistema extrai bloco e apartamento automaticamente
       ↓
5. Porteiro confirma quantidade de volumes → Status: RECEBIDA
       ↓
6. Sistema localiza o morador e dispara notificação (Push/E-mail/SMS/WhatsApp) → Status: NOTIFICADA
       ↓
7. Morador comparece à portaria e assina na tela (SignaturePad)
       ↓
8. Sistema registra assinatura, data/hora e auditoria → Status: RETIRADA
```

---

## 🏗️ Arquitetura

```text
condominio-encomendas/
├── src/                               # Backend API (Fastify + TypeScript)
│   ├── db/                            # Conexão Neon PostgreSQL & schema Drizzle ORM
│   ├── lib/                           # Utilitários (leitura de etiquetas, redação de logs)
│   ├── middleware/                    # Autenticação JWT, controle de acesso e rate limiting
│   ├── routes/                        # Rotas REST (auth, blocos, encomendas, moradores)
│   ├── services/                      # Regras de negócio, notificações e sessões
│   ├── types/                         # Enums e tipagens compartilhadas
│   └── index.ts                       # Entry point da API + Swagger UI
├── frontend/                          # Frontend SPA/PWA (React + Vite + Tailwind CSS)
│   ├── src/
│   │   ├── components/                # BarcodeScanner, SignaturePad, Modais, Layout, Toast
│   │   ├── contexts/                  # AuthContext
│   │   ├── hooks/                     # Hooks customizados
│   │   ├── lib/                       # Cliente HTTP (Axios), formatadores e utilitários
│   │   ├── pages/                     # Portaria, Encomendas, Moradores, Dashboard, Perfil
│   │   └── styles/                    # Estilos globais e tema
│   └── package.json
├── scripts/                           # Migrações SQL, segurança (RLS) e seeds
│   └── migrations/                    # Migrações versionadas de integridade e sessões
├── tests/                             # Suíte de testes automatizados
│   ├── unit/                          # Testes unitários (Vitest)
│   └── e2e/                           # Testes ponta a ponta (Playwright)
├── docs/                              # Especificação técnica e guia de implantação RLS
└── package.json
```

---

## 🛠️ Tecnologias

| Camada | Stack |
| :--- | :--- |
| **Backend** | Node.js 20+, TypeScript 5, Fastify 5, Zod, `fastify-type-provider-zod`, Swagger/OpenAPI |
| **Banco de Dados** | Neon PostgreSQL (Serverless), Drizzle ORM, Row-Level Security (RLS) |
| **Segurança** | JWT com cookies HttpOnly (`@fastify/cookie`), `bcryptjs`, `@fastify/rate-limit`, `@fastify/cors` |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router 7, React Hook Form, Lucide React |
| **PWA & Hardware** | `vite-plugin-pwa` (Workbox), `html5-qrcode` (câmera), Canvas API (assinatura digital) |
| **Testes** | Vitest (unitários) e Playwright (E2E) |

---

## 🚀 Instalação e Execução

### Pré-requisitos
- **Node.js 20+** e **npm**
- Banco de dados **PostgreSQL** (recomendado: [Neon](https://neon.tech/))
- *(Opcional)* Credenciais para **Firebase Push**, **SendGrid** e **Twilio** (SMS/WhatsApp)

### 1. Configurar o Backend

```bash
# Instalar dependências da raiz (API)
npm install

# Configurar variáveis de ambiente
cp .env.example .env
# Edite o arquivo .env com sua DATABASE_URL e JWT_SECRET

# Executar migrações e seed inicial
npm run db:migrate
npm run db:migrate:security
npm run db:seed

# Iniciar servidor em desenvolvimento (http://localhost:3000)
npm run dev
```

### 2. Configurar o Frontend

```bash
cd frontend
npm install

# Iniciar interface em desenvolvimento (http://localhost:5173)
npm run dev
```

> **Documentação Interativa da API:** Com o backend em execução, acesse `http://localhost:3000/docs` (Swagger UI).

---

## ⚙️ Variáveis de Ambiente

Consulte o arquivo [`.env.example`](.env.example) para a lista completa:

| Variável | Descrição | Obrigatória |
| :--- | :--- | :---: |
| `DATABASE_URL` | String de conexão PostgreSQL (Neon) | ✅ |
| `JWT_SECRET` | Segredo para assinatura de tokens JWT (mín. 32 caracteres) | ✅ |
| `PORT` | Porta da API (padrão: `3000`) | ❌ |
| `NODE_ENV` | Ambiente (`development`, `production`, `test`) | ❌ |
| `FRONTEND_URL` | Origem permitida pelo CORS (padrão: `http://localhost:5173`) | ❌ |
| `FIREBASE_*` | Credenciais do Firebase Cloud Messaging (Push) | ❌ |
| `SENDGRID_*` | Chave e remetente para e-mails transacionais | ❌ |
| `TWILIO_*` / `WHATSAPP_*` | Credenciais para envio de SMS e WhatsApp | ❌ |

---

## 🔌 API Endpoints

### Autenticação (`/auth`)
- `POST /auth/login` — Autenticação de usuário
- `POST /auth/register` — Cadastro de usuário (síndico/admin)
- `GET /auth/me` — Dados do usuário autenticado
- `GET /auth/usuarios` — Listagem de usuários do condomínio

### Encomendas (`/encomendas`)
- `POST /encomendas` — Registrar nova encomenda
- `POST /encomendas/scan` — Processar leitura de etiqueta
- `GET /encomendas` — Listar encomendas com filtros e paginação
- `GET /encomendas/:id` — Detalhes da encomenda
- `PUT /encomendas/:id/retirada` — Confirmar retirada com assinatura digital
- `GET /encomendas/pendentes/listar` — Listar encomendas pendentes
- `GET /encomendas/resumo/dashboard` — Métricas para o dashboard
- `GET /encomendas/:id/historico` — Histórico de auditoria da encomenda

### Moradores & Blocos (`/moradores`, `/blocos`)
- `GET /moradores` • `POST /moradores` • `PUT /moradores/:id` • `DELETE /moradores/:id`
- `GET /moradores/me/encomendas` — Consulta de encomendas do morador logado
- Gestão de blocos e apartamentos em `/blocos`

---

## 🧪 Testes

```bash
# Testes unitários (Vitest)
npm test

# Testes E2E (Playwright)
npx playwright test
```

---

## 🛡️ Segurança

- Autenticação via **JWT** com expiração configurada e suporte a sessões auditáveis.
- Senhas armazenadas com hash **bcrypt**.
- Validação rigorosa de entrada com **Zod**.
- **Rate limiting** e **CORS** configuráveis.
- Suporte a **Row-Level Security (RLS)** no PostgreSQL ([guia de implantação](docs/rls-implantacao.md)).
- Redação automática de dados sensíveis em logs.

---

## 📄 Licença

Este projeto está sob a licença **MIT**. Consulte o arquivo de licença para mais detalhes.

---

<div align="center">
  Feito com dedicação para modernizar a portaria de condomínios residenciais.
</div>
