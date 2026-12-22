# PaiseWise: Intelligent Personal Finance Platform

> A production-grade, full-stack finance tracker with AI-powered insights, real bank integration via Plaid, live currency conversion, anomaly detection, and smart budget alerts.

---

## 🏗 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18 + TypeScript, TailwindCSS-style CSS, Recharts |
| **Backend** | Node.js + Express + TypeScript |
| **Database** | PostgreSQL + Prisma ORM |
| **Auth** | JWT (access + refresh token rotation) + bcrypt |
| **AI** | Claude API (claude-sonnet-4-6) — streaming chat + report generation |
| **Banking** | Plaid API — real bank account connection + transaction sync |
| **Currency** | ExchangeRate API — live rates + conversion |
| **Caching** | Redis |
| **Deployment** | Docker + docker-compose |

---

## 🚀 How to Run (Step by Step)

### Prerequisites
- Node.js 18+ and npm
- Docker + Docker Compose
- Git

---

### Option A: Run with Docker (Recommended — One Command)

**Step 1:** Clone and enter the project
```bash
git clone <your-repo-url>
cd paise-wise
```

**Step 2:** Set up environment variables
```bash
cp .env.example .env
```

Then edit `.env` and fill in your API keys:
```env
ANTHROPIC_API_KEY=sk-ant-your-key-here
PLAID_CLIENT_ID=your_plaid_client_id
PLAID_SECRET=your_plaid_sandbox_secret
EXCHANGE_RATE_API_KEY=your_key_here
```

**Step 3:** Start everything with Docker
```bash
docker-compose up --build
```

**Step 4:** Run database migrations + seed demo data
```bash
# In a new terminal (while docker is running)
docker exec paisewise_backend npx prisma migrate dev --name init
docker exec paisewise_backend npx ts-node src/prisma/seed.ts
```

**Step 5:** Open the app
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Demo login: `demo@example.com` / `password123`

---

### Option B: Run Locally (Without Docker)

#### 1. Start PostgreSQL and Redis

Using Docker just for DBs:
```bash
docker run -d --name paisewise_pg -e POSTGRES_USER=paisewise -e POSTGRES_PASSWORD=paisewise_secret -e POSTGRES_DB=paisewise_db -p 5432:5432 postgres:15-alpine
docker run -d --name paisewise_redis -p 6379:6379 redis:7-alpine
```

Or install PostgreSQL and Redis natively on your machine.

---

#### 2. Set Up Backend

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp ../.env.example .env
```

Edit `backend/.env`:
```env
DATABASE_URL=postgresql://paisewise:paisewise_secret@localhost:5432/paisewise_db
REDIS_URL=redis://localhost:6379
JWT_SECRET=any_random_secret_string_here
JWT_REFRESH_SECRET=another_random_secret_here
ANTHROPIC_API_KEY=sk-ant-your-key
PLAID_CLIENT_ID=your_plaid_id
PLAID_SECRET=your_plaid_secret
PLAID_ENV=sandbox
EXCHANGE_RATE_API_KEY=your_key
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
```

```bash
# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev --name init

# Seed demo data
npx ts-node src/prisma/seed.ts

# Start backend in dev mode
npm run dev
```

Backend runs at http://localhost:5000

---

#### 3. Set Up Frontend

```bash
cd frontend

# Install dependencies
npm install

# Create .env (optional, proxy is set in package.json)
echo "REACT_APP_API_URL=http://localhost:5000/api" > .env

# Start frontend
npm start
```

Frontend runs at http://localhost:3000

---

## 🔑 Getting API Keys

### 1. Anthropic (Claude AI) — Required for AI Advisor
- Go to: https://console.anthropic.com
- Create API Key → copy it as `ANTHROPIC_API_KEY`

### 2. Plaid (Bank Integration) — Required for Accounts page
- Go to: https://dashboard.plaid.com
- Create a free account → Dashboard → Team Settings → Keys
- Copy **Client ID** → `PLAID_CLIENT_ID`
- Copy **Sandbox Secret** → `PLAID_SECRET`
- For testing: username `user_good`, password `pass_good`

### 3. ExchangeRate API — Required for Currency Converter
- Go to: https://www.exchangerate-api.com
- Free plan available (1,500 requests/month)
- Copy API Key → `EXCHANGE_RATE_API_KEY`

---

## 📁 Project Structure

```
paise-wise/
├── docker-compose.yml
├── .env.example
│
├── backend/
│   ├── src/
│   │   ├── index.ts                  ← Express app entry
│   │   ├── config/
│   │   │   ├── prisma.ts             ← DB client
│   │   │   └── redis.ts              ← Cache client
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts    ← Register, login, refresh
│   │   │   ├── transaction.controller.ts
│   │   │   ├── budget.controller.ts
│   │   │   ├── analytics.controller.ts
│   │   │   ├── ai.controller.ts      ← Claude API streaming
│   │   │   ├── plaid.controller.ts   ← Bank integration
│   │   │   ├── currency.controller.ts← Live exchange rates
│   │   │   └── alert.controller.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts    ← JWT verification
│   │   │   └── error.middleware.ts
│   │   ├── routes/                   ← All route definitions
│   │   ├── services/
│   │   │   ├── anomaly.service.ts    ← Statistical anomaly detection
│   │   │   └── alert.service.ts      ← Budget breach alerts
│   │   ├── prisma/
│   │   │   └── seed.ts               ← Demo data seeder
│   │   └── utils/
│   │       └── logger.ts             ← Winston logger
│   ├── prisma/
│   │   └── schema.prisma             ← DB schema
│   └── Dockerfile
│
└── frontend/
    ├── src/
    │   ├── App.tsx                   ← Router setup
    │   ├── index.css                 ← Global styles
    │   ├── types/index.ts            ← TypeScript types
    │   ├── services/api.ts           ← All API calls + Axios interceptors
    │   ├── store/authStore.ts        ← Auth state management
    │   ├── components/
    │   │   └── layout/
    │   │       └── AppLayout.tsx     ← Sidebar + topbar
    │   └── pages/
    │       ├── LoginPage.tsx
    │       ├── RegisterPage.tsx
    │       ├── DashboardPage.tsx     ← Main overview
    │       ├── TransactionsPage.tsx  ← Full CRUD + filters + export
    │       ├── BudgetsPage.tsx       ← Budget management + progress
    │       ├── AnalyticsPage.tsx     ← Charts + currency converter
    │       ├── AiAdvisorPage.tsx     ← Streaming AI chat
    │       ├── AccountsPage.tsx      ← Plaid bank connection
    │       └── SettingsPage.tsx      ← Profile + alerts
    ├── Dockerfile
    └── nginx.conf
```

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 Auth | JWT access + refresh tokens, bcrypt hashing, token rotation |
| 📊 Dashboard | Income/expense overview, 6-month trend, category pie chart |
| 💳 Transactions | Full CRUD, pagination, search, category/type filters, CSV export |
| 🎯 Budgets | Monthly budget limits per category, real-time progress, alerts |
| 📈 Analytics | Bar/line/area charts, savings rate, net worth, category breakdown |
| 🤖 AI Advisor | Streaming Claude chat with full financial context, monthly reports |
| 🏦 Plaid | Real bank account connection, automatic transaction import |
| 💱 Currency | Live exchange rates, multi-currency conversion |
| 🚨 Anomaly Detection | Statistical analysis (2σ), large transaction alerts |
| 🔔 Budget Alerts | 80% warning + 100% exceeded notifications |
| 🐳 Docker | Full containerization, production-ready |

---

## 🔌 API Endpoints

```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/logout
GET    /api/auth/me
PUT    /api/auth/profile

GET    /api/transactions
POST   /api/transactions
PUT    /api/transactions/:id
DELETE /api/transactions/:id
GET    /api/transactions/export/csv

GET    /api/analytics/dashboard
GET    /api/analytics/trend
GET    /api/analytics/categories
GET    /api/analytics/net-worth

GET    /api/budgets
POST   /api/budgets
DELETE /api/budgets/:id

POST   /api/ai/chat          ← SSE streaming
POST   /api/ai/report
GET    /api/ai/chats
DELETE /api/ai/chats/:id

POST   /api/plaid/link-token
POST   /api/plaid/exchange-token
POST   /api/plaid/sync
GET    /api/plaid/accounts
DELETE /api/plaid/accounts/:itemId

GET    /api/currency/rates
GET    /api/currency/convert

GET    /api/alerts
GET    /api/alerts/unread-count
PATCH  /api/alerts/:id/read
```

---

## 🔒 Security Features

- JWT with 15-min access token + 7-day rotating refresh token
- Passwords hashed with bcrypt (12 rounds)
- Helmet.js security headers (CSP, HSTS, X-Frame-Options)
- Global rate limiting (200 req/15min)
- Auth-specific rate limiting (10 req/15min)
- Redis caching with TTL
- Input validation on all endpoints
- CORS restricted to frontend origin

---

## 🌐 Deployment

### Deploy to Railway (Free)
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

Set environment variables in Railway dashboard.

### Deploy to Render
1. Connect GitHub repo to Render
2. Add PostgreSQL + Redis services
3. Set environment variables
4. Deploy backend as Web Service, frontend as Static Site

---

*Built with ❤️ — PaiseWise demonstrates: REST API design, JWT auth, Prisma ORM, Redis caching, Plaid integration, Claude AI streaming, real-time anomaly detection, and React data visualization.*
