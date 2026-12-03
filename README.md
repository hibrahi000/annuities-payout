<div align="center">

# 🏦 Annuities Payout Platform

**Financial Payout Engine, ACID PostgreSQL Ledger & Idempotent Disbursement Architecture**

[![CI](https://github.com/hibrahi000/annuities-payout/actions/workflows/ci.yml/badge.svg)](https://github.com/hibrahi000/annuities-payout/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22_LTS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

[Architecture](#-architecture-overview) • [Tech Stack](#-tech-stack) • [API Reference](#-api-reference) • [Local Setup](#-local-setup) • [Project Structure](#-project-structure)

</div>

---

## 📖 Overview

The **Annuities Payout Platform** is a full-stack financial application designed to modernize legacy batch annuity payout workflows into a resilient TypeScript/Node.js and PostgreSQL service architecture.

It computes deterministic multi-frequency annuity amortization schedules, enforces financial correctness through integer-cent/decimal precision, guards disbursement state transitions with ACID PostgreSQL transactions and row-level locking, and prevents duplicate payouts with request-level idempotency keys.

---

## 🏗 Architecture Overview

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite + TypeScript)"]
        DASH[Policy Ledger Dashboard]
        SIM[Amortization Simulator & Disbursement View]
    end

    subgraph API["Backend Service (Node.js + Express + TypeScript)"]
        ROUT[Modular Express Routers & Input Validation]
        CALC[Integer-Cent / Decimal Payout Engine]
        TX[ACID Transaction & Idempotency Guard]
    end

    subgraph Data["Persistence & Cloud Extensions"]
        PG[(PostgreSQL 16\nNUMERIC/DECIMAL Ledger\nRow-Level Locks & Unique Keys)]
        S3[(AWS S3 / LocalStack\nStatement Receipt Archival)]
    end

    DASH -->|REST API| ROUT
    SIM -->|POST + Idempotency-Key| ROUT
    ROUT --> CALC
    ROUT --> TX
    TX -->|BEGIN / SELECT FOR UPDATE / COMMIT| PG
    TX -.->|Optional Statement Export| S3
```

### Financial Integrity & Reliability Pillars

| Pillar | Design & Implementation |
| :--- | :--- |
| **Integer-Cent & Decimal Financial Precision** | Monetary calculations convert dollar figures to integer cents (`Math.round(amount * 100)`) during amortization (`PMT = P * [r(1+r)^n] / [(1+r)^n - 1]`) with explicit 0%-APR handling and terminal-period rounding reconciliation, backed by exact `NUMERIC`/`DECIMAL` (or integer-cent `BIGINT`) columns in PostgreSQL to eliminate IEEE-754 floating-point drift. |
| **PostgreSQL Transactions & Locking** | State-mutating payout disbursements execute inside explicit ACID `BEGIN` / `COMMIT` / `ROLLBACK` transactions using row-level locking (`SELECT ... FOR UPDATE`) on target policy rows. Concurrent disbursement requests for the same policy are serialized at the database layer so remaining principal and schedule state can never race or go negative. |
| **Idempotency** | Mutating disbursement endpoints accept an `Idempotency-Key` header enforced by a PostgreSQL `UNIQUE` constraint on disbursement/idempotency records. Network retries, client double-clicks, or webhook replays safely return the original disbursement receipt instead of double-paying funds. |
| **Query Performance** | Policy summaries aggregate disbursement totals in single-pass SQL queries (`LEFT JOIN` + `COALESCE(SUM(...), 0)`) indexed by `(policy_id, scheduled_date DESC)` to avoid N+1 database round trips. |
| **Automated CI Pipeline** | GitHub Actions (`.github/workflows/ci.yml`) runs clean dependency installation (`npm ci`), TypeScript compilation/builds, and tests across both `server/` and `client/` on every push and pull request to `main`. |

### Idempotent Disbursement Transaction Flow

```mermaid
sequenceDiagram
    autonumber
    actor Advisor
    participant React as React 19 Client
    participant API as Node/Express API
    participant DB as PostgreSQL 16

    Advisor->>React: Trigger Payout Disbursement
    React->>API: POST /api/policies/:id/disburse (Idempotency-Key)
    API->>DB: BEGIN Transaction
    API->>DB: Check Idempotency-Key & SELECT policy FOR UPDATE
    alt Duplicate Idempotency-Key
        DB-->>API: Return existing committed disbursement record
        API->>DB: ROLLBACK (no-op)
        API-->>React: 200 OK (Cached Disbursement Receipt)
    else New Idempotency-Key
        API->>DB: Validate remaining balance & INSERT disbursement
        API->>DB: Update ledger state & COMMIT Transaction
        API-->>React: 201 Created (Disbursement Receipt)
    end
```

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend (`server/`)** | Node.js 22 LTS, Express, TypeScript 5, `pg` (node-postgres), `tsx`, `dotenv`, `cors` |
| **Frontend (`client/`)** | React 19, Vite 6, TypeScript 5 |
| **Database** | PostgreSQL 16 (`postgres:16-alpine` via Docker Compose) |
| **Cloud / Local Emulation (Optional)** | AWS S3 / Lambda / CloudWatch patterns, LocalStack (`lstk`) |
| **CI/CD & Tooling** | GitHub Actions (`.github/workflows/ci.yml`), Docker Compose, `concurrently` |

---

## 🔌 API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Verifies API and PostgreSQL database connectivity |
| `GET` | `/api/policies` | Lists annuity policies with aggregated disbursement totals |
| `POST` | `/api/payouts/calculate` | Computes a deterministic amortization schedule (`MONTHLY`, `QUARTERLY`, `ANNUAL`) |
| `POST` | `/api/policies/:id/disburse` | Executes an idempotent, transactionally locked payout disbursement *(planned/in-progress)* |

---

## 🚀 Local Setup

### Prerequisites

- **Node.js** `20+` (CI uses **Node 22 LTS**) & **npm**
- **Docker** (Docker Desktop or OrbStack) with **Docker Compose**

### 1. Clone & Configure Environment

```bash
git clone https://github.com/hibrahi000/annuities-payout.git
cd annuities-payout

cp server/.env.example server/.env
```

Review `server/.env` to ensure it matches the PostgreSQL container settings in `docker-compose.yml` (`annuities_dev`, port `5432`).

### 2. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 3. Start PostgreSQL, Backend API & React Client

Start everything together from the repository root:

```bash
npm run dev:all
```

Or run each component individually in separate terminals:

```bash
# 1. Start PostgreSQL 16 container
npm run db:up

# 2. Start Express + TypeScript API
npm run server:dev

# 3. Start React + Vite frontend
npm run client:dev
```

- **React Dashboard:** `http://localhost:5173`
- **Backend API:** `http://localhost:4000`
- **PostgreSQL 16:** `localhost:5432` (`annuities_dev`)

### 4. Build & Test Locally (Matches GitHub Actions CI)

```bash
# Server build & tests
npm --prefix server run build
npm --prefix server run test --if-present

# Client typecheck, build & tests
npm --prefix client run build
npm --prefix client run test --if-present
```

To stop the PostgreSQL container:

```bash
npm run db:down
```

---

## 📂 Project Structure

```text
annuities-payout/
├── .github/
│   └── workflows/
│       └── ci.yml                       # GitHub Actions CI (install, build, test on main)
├── client/                              # React 19 + Vite + TypeScript frontend
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       └── main.tsx
├── server/                              # Node.js + Express + TypeScript API
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── db/
│       │   └── pool.ts                  # PostgreSQL connection pool
│       ├── routes/
│       │   ├── index.ts                 # API router mount
│       │   ├── health.ts                # Health & DB connectivity check
│       │   ├── policies.ts              # Annuity policy endpoints
│       │   └── payouts.ts               # Amortization schedule calculator endpoint
│       ├── services/
│       │   └── payoutCalculator.ts      # Integer-cent amortization engine
│       ├── types/
│       │   └── annuity.ts               # Domain & API TypeScript models
│       └── index.ts
├── docker-compose.yml                   # Local PostgreSQL 16 service
├── package.json                         # Root workspace scripts (dev:all, db:up, db:down)
└── README.md
```

---

<div align="center">
Engineered by <a href="https://github.com/hibrahi000">Hashmat Ibrahimi</a> · <a href="https://hibrahi000.github.io/">Portfolio</a> · <a href="https://www.linkedin.com/in/hashmat-ibrahimi">LinkedIn</a>
</div>
