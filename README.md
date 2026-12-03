# RifaPrime — Sistema de Rifas Online com PIX Estático

Sistema completo de rifas com **NestJS + Prisma + PostgreSQL** no backend (estruturado com **SOLID**, **DDD** e **Clean Architecture**) e **Next.js 15 + Tailwind CSS** no frontend, pronto para rodar localmente com **Docker** e fazer deploy contínuo via **Git + Dokploy** na **Oracle Cloud VPS** (compatível com ARM64 Ampere e AMD64).

---

## Principais Funcionalidades

- **PIX Estático padrão BACEN (EMVCo BR Code + CRC16-CCITT)**: gera QR Code escaneável e código **PIX Copia e Cola** com valor exato e `txId` único do pedido.
- **Escolha Híbrida de Cotas**:
  - **Modo Aleatório ("Surpresinha")** com seleção criptograficamente justa (Fisher-Yates + `crypto.randomInt`).
  - **Pacotes Promocionais** configuráveis por rifa com cálculo automático de desconto no domínio.
  - **Grade Manual Interativa** com filtros (Livres, Reservados, Pagos, Selecionados), busca por número e paginação.
- **Proteção contra Duplicidade (Concorrência)**: constraint `UNIQUE(raffle_id, number)` no PostgreSQL + transação ACID.
- **Expiração Automática**: Cron job a cada minuto libera cotas de reservas PIX vencidas.
- **Autenticação JWT & Controle de Papéis (`USER` / `ADMIN`)** + **Consulta Pública Rápida** de bilhetes por e-mail, WhatsApp ou código do pedido (`RF-...`).
- **Área Administrativa (`/admin`)**:
  - Dashboard com métricas financeiras e de cotas.
  - Fila de aprovação manual de PIX (Aprovar / Recusar com liberação imediata de cotas).
  - CRUD de Rifas com construtor de pacotes promocionais e **Sorteio** (aleatório criptográfico ou por número oficial da Loteria Federal).
  - Configurações editáveis do PIX (chave PIX, nome do recebedor, cidade, tempo de expiração, WhatsApp de suporte).

---

## Arquitetura do Backend (Clean Architecture + DDD + SOLID)

Cada módulo em `backend/src/modules/` (`auth`, `raffles`, `orders`, `settings`) está dividido em 4 camadas desacopladas:

```text
backend/src/
├── shared/domain/              # Entity base, ValueObject base, UniqueEntityId, DomainErrors
├── infrastructure/             # PrismaService, DomainExceptionFilter, HealthController
└── modules/<context>/
    ├── domain/                 # Entidades, Value Objects (Money, Email, Phone, Slug, PixKey, OrderCode, TicketNumber), Enums e Interfaces de Repositório
    ├── application/            # DTOs (class-validator), Ports (IPixGenerator, IPasswordHasher, ITokenProvider) e Use Cases
    ├── infrastructure/         # Mappers, Repositórios Prisma, Adapters (StaticPixBrCodeAdapter, Bcrypt, JWT), Schedulers
    └── presentation/           # Controllers REST, Guards (JwtAuthGuard, RolesGuard) e Decorators
```

---

## Como Rodar Localmente com Docker

1. Copie o arquivo de variáveis de ambiente:
   ```bash
   cp .env.example .env
   ```
2. Suba a stack completa (PostgreSQL + NestJS API + Next.js):
   ```bash
   docker compose up --build
   ```
3. Acesse:
   - **Frontend**: http://localhost:3050
   - **Painel Admin**: http://localhost:3050/admin
   - **API Docs (Swagger)**: http://localhost:3333/api/docs
   - **Healthcheck**: http://localhost:3333/api/health
   - **PostgreSQL (host)**: `localhost:5439`

### Credenciais Admin padrão (criadas automaticamente pelo seed)
- **E-mail**: `admin@rifas.com`
- **Senha**: `Admin@123456`
> Altere `ADMIN_EMAIL`, `ADMIN_PASSWORD` e `JWT_SECRET` antes de publicar em produção!

---

## Como Rodar em Modo Desenvolvimento (sem Docker nos apps)

Suba apenas o PostgreSQL no Docker:
```bash
docker compose up -d postgres
```

No **Backend**:
```bash
cd backend
cp ../.env.example .env
# Ajuste DATABASE_URL para apontar para localhost:5439
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run start:dev
```

No **Frontend**:
```bash
cd frontend
npm install
npm run dev
```

---

## Deploy na Oracle Cloud VPS com Dokploy + Git

1. Faça push deste repositório para seu GitHub / GitLab / Gitea.
2. No painel do **Dokploy**:
   - Crie um novo projeto → **Add Service** → **Compose**.
   - Em **Provider**, conecte seu repositório Git e branch principal (`main`).
   - Em **Compose Path**, informe: `docker-compose.dokploy.yml`.
3. Na aba **Environment** do Dokploy, configure:
   ```env
   POSTGRES_USER=rifas_user
   POSTGRES_PASSWORD=SENHA_FORTE_AQUI
   POSTGRES_DB=rifas_db
   JWT_SECRET=CHAVE_SECRETA_MINIMO_32_CARACTERES
   CORS_ORIGIN=https://rifas.seudominio.com
   ADMIN_NAME=Administrador
   ADMIN_EMAIL=seuadmin@seudominio.com
   ADMIN_PASSWORD=SENHA_ADMIN_FORTE
   ADMIN_PHONE=11999999999
   PIX_KEY=sua-chave-pix-aqui
   PIX_MERCHANT_NAME=SUA EMPRESA
   PIX_MERCHANT_CITY=SAO PAULO
   PIX_EXPIRATION_MINUTES=30
   PIX_WHATSAPP_SUPPORT=5511999999999
   NEXT_PUBLIC_API_URL=https://api.seudominio.com/api
   NEXT_PUBLIC_APP_NAME=RifaPrime
   ```
4. Na aba **Domains** do Dokploy, adicione dois domínios com HTTPS (Let's Encrypt):
   - `rifas.seudominio.com` → Service: `frontend` → Container Port: `3000`
   - `api.seudominio.com` → Service: `backend` → Container Port: `3333`
5. Clique em **Deploy** (e ative **Auto Deploy** no webhook do Git para deploy automático a cada push!).
   > O `schema.prisma` já inclui `binaryTargets` para **x86_64** e **ARM64 (Oracle Ampere)**, funcionando sem ajustes em ambos os tipos de VPS da Oracle Cloud.
