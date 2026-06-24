# 🛡️ SecureTenant VMS — Vulnerability Management System

A production-grade **multi-tenant vulnerability management platform** demonstrating advanced **PostgreSQL Row-Level Security (RLS)** for complete data isolation between organizations.

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=for-the-badge&logo=postgresql)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi)
![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker)

---

## 📋 Table of Contents

- [Architecture Overview](#architecture-overview)
- [Security Architecture](#security-architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Database Schema](#database-schema)
- [Row-Level Security](#row-level-security)
- [API Documentation](#api-documentation)
- [User Roles](#user-roles)
- [Seed Data](#seed-data)
- [Frontend Pages](#frontend-pages)
- [Security Explanation](#security-explanation)

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Docker Network                          │
│                                                                 │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │   Frontend    │  │     Backend      │  │    PostgreSQL     │  │
│  │  React/Nginx  │──│    FastAPI       │──│   with RLS       │  │
│  │  Port: 3000   │  │  Port: 8000      │  │  Port: 5432      │  │
│  └──────────────┘  └──────────────────┘  └──────────────────┘  │
│                                                                 │
│  Features:          Features:             Features:             │
│  • Vite + React     • JWT Auth            • Row-Level Security  │
│  • Tailwind v4      • RBAC Middleware      • Tenant Isolation    │
│  • Recharts         • RLS Middleware       • Audit Triggers      │
│  • Dark Mode        • Rate Limiting        • Dual-Role Access    │
│  • Glassmorphism    • Audit Logging        • UUID Primary Keys   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔒 Security Architecture

| Layer | Mechanism | Purpose |
|-------|-----------|---------|
| **Network** | Docker network isolation | Services only communicate internally |
| **Transport** | Secure HTTP headers (X-Frame-Options, CSP, HSTS) | XSS, CSRF, clickjacking protection |
| **Authentication** | JWT Access Token (30 min) + Refresh Token (7 days) | Identity verification |
| **Authorization** | Role-Based Access Control (RBAC) | Endpoint-level access control |
| **Data** | PostgreSQL Row-Level Security (RLS) | Tenant isolation at the database level |
| **Input** | Pydantic v2 validation | Prevents injection and malformed data |
| **Rate Limiting** | SlowAPI (100 req/min) | Prevents brute-force attacks |
| **Audit** | `audit_logs` table | Full mutation traceability |
| **Password** | bcrypt hashing (passlib) | Secure credential storage |

### Defense in Depth — How RLS Works

The application uses **two PostgreSQL roles**:

1. **`securetenant_admin`** — Superuser role used only for Alembic migrations. Bypasses all RLS.
2. **`securetenant_app`** — Restricted role used by the application at runtime. Subject to all RLS policies.

On every API request:
1. JWT middleware extracts the user's `organization_id` and `role` from the token
2. Before executing any query, the middleware sets PostgreSQL session variables:
   ```sql
   SET LOCAL app.current_tenant_id = '<org_id>';
   SET LOCAL app.current_user_role = '<role>';
   ```
3. `SET LOCAL` scopes these variables to the current **transaction only** — they auto-reset on commit/rollback
4. RLS policies on every table check these variables:
   ```sql
   CREATE POLICY tenant_isolation ON assets
       USING (
           current_setting('app.current_user_role', true) = 'super_admin'
           OR organization_id = current_setting('app.current_tenant_id', true)::uuid
       );
   ```

**Even if an attacker bypasses the application layer and runs raw SQL**, the RLS policies enforce isolation because the database connection uses the restricted `securetenant_app` role.

---

## 🛠️ Tech Stack

### Backend
- **FastAPI** — Modern async Python web framework
- **SQLAlchemy 2.0** — Async ORM with mapped_column syntax
- **Alembic** — Database migration tool
- **PyJWT** — JWT token encoding/decoding
- **passlib[bcrypt]** — Password hashing
- **SlowAPI** — Rate limiting
- **Pydantic v2** — Data validation and serialization

### Frontend
- **React 18** — UI library
- **Vite** — Build tool
- **Tailwind CSS v4** — Utility-first CSS (CSS-first configuration)
- **React Router v7** — Client-side routing
- **Axios** — HTTP client with interceptors
- **Recharts** — Dashboard charts
- **Lucide React** — Icon library

### Database
- **PostgreSQL 16** — With native Row-Level Security
- **UUID** primary keys — Prevents enumeration attacks

### Infrastructure
- **Docker** — Containerization
- **Docker Compose** — Multi-service orchestration
- **Nginx** — Production frontend serving with security headers

---

## 📁 Project Structure

```
securetenant-vms/
├── docker-compose.yml          # Multi-service orchestration
├── .env.example                # Environment variable template
├── .env                        # Local environment (gitignored)
├── README.md
│
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   │       └── 001_initial_schema.py
│   ├── db_init/
│   │   └── 01_create_app_user.sql
│   └── app/
│       ├── main.py             # FastAPI entry point
│       ├── config.py           # Pydantic settings
│       ├── seed.py             # Demo data seeder
│       ├── db/                 # Database layer
│       │   ├── base.py         # Declarative base
│       │   ├── session.py      # Engine + sessions
│       │   └── rls.py          # RLS SQL policies
│       ├── models/             # SQLAlchemy models
│       ├── schemas/            # Pydantic schemas
│       ├── core/               # Security, RBAC, rate limiting
│       ├── middleware/         # RLS + security headers
│       └── api/v1/            # API route handlers
│
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css           # Tailwind + design tokens
        ├── api/                # Axios client
        ├── contexts/           # Auth + Theme contexts
        ├── components/         # Reusable UI components
        └── pages/              # Page components
```

---

## 🚀 Quick Start

### Prerequisites
- Docker and Docker Compose installed
- Git

### Installation

```bash
# 1. Clone the repository
git clone <repository-url>
cd securetenant-vms

# 2. Copy environment file
cp .env.example .env

# 3. Start all services
docker-compose up --build

# 4. Access the application
# Frontend:  http://localhost:3000
# Backend:   http://localhost:8000
# API Docs:  http://localhost:8000/docs
# Database:  localhost:5432
```

### Default Credentials (Seed Data)

| Role | Email | Password | Organization |
|------|-------|----------|--------------|
| Super Admin | admin@securetenant.io | Admin123!@# | — (all orgs) |
| Org Admin | admin@acmecorp.io | OrgAdmin123! | Acme Corp |
| Analyst | analyst@acmecorp.io | Analyst123! | Acme Corp |
| Viewer | viewer@acmecorp.io | Viewer123! | Acme Corp |
| Org Admin | admin@globex.io | OrgAdmin123! | Globex Inc |
| Analyst | analyst@globex.io | Analyst123! | Globex Inc |
| Viewer | viewer@globex.io | Viewer123! | Globex Inc |

---

## 🗄️ Database Schema

### Entity-Relationship Diagram

```
organizations ──┬── users ─── user_roles
                ├── assets ─────────────┐
                ├── scans ──────────────┤
                ├── vulnerabilities ────┤── findings
                └── audit_logs          │
                                        └──────────────
```

### Tables

| Table | Description | RLS Enabled |
|-------|-------------|:-----------:|
| `organizations` | Tenant organizations | ✅ |
| `users` | System users | ✅ |
| `user_roles` | Role assignments | ✅ |
| `assets` | IT assets (servers, apps, APIs) | ✅ |
| `scans` | Vulnerability scans | ✅ |
| `vulnerabilities` | Known vulnerabilities | ✅ |
| `findings` | Scan findings linking assets to vulns | ✅ |
| `audit_logs` | Audit trail of all actions | ✅ |

---

## 🔐 Row-Level Security

### Policy Design

Every business table has two RLS policies:

**1. SELECT/UPDATE/DELETE Policy (`tenant_isolation`)**
```sql
CREATE POLICY tenant_isolation ON <table>
    FOR ALL
    USING (
        current_setting('app.current_user_role', true) = 'super_admin'
        OR organization_id = current_setting('app.current_tenant_id', true)::uuid
    );
```

**2. INSERT Policy (`tenant_insert`)**
```sql
CREATE POLICY tenant_insert ON <table>
    FOR INSERT
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'super_admin'
        OR organization_id = current_setting('app.current_tenant_id', true)::uuid
    );
```

### How It Enforces Isolation

| User Role | Sees Own Org Data | Sees Other Org Data | Can Insert Into Other Org |
|-----------|:-:|:-:|:-:|
| Super Admin | ✅ | ✅ | ✅ |
| Org Admin | ✅ | ❌ | ❌ |
| Analyst | ✅ | ❌ | ❌ |
| Viewer | ✅ | ❌ | ❌ |

---

## 📡 API Documentation

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user + organization |
| POST | `/api/v1/auth/login` | Login and receive JWT tokens |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/logout` | Logout and revoke refresh token |

### Organizations
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/organizations` | List organizations | super_admin |
| POST | `/api/v1/organizations` | Create organization | super_admin |
| GET | `/api/v1/organizations/{id}` | Get organization | org_admin+ |
| PUT | `/api/v1/organizations/{id}` | Update organization | org_admin+ |
| DELETE | `/api/v1/organizations/{id}` | Delete organization | super_admin |

### Assets
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/assets` | List assets | viewer+ |
| POST | `/api/v1/assets` | Create asset | analyst+ |
| GET | `/api/v1/assets/{id}` | Get asset | viewer+ |
| PUT | `/api/v1/assets/{id}` | Update asset | analyst+ |
| DELETE | `/api/v1/assets/{id}` | Delete asset | org_admin+ |

### Scans
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/scans` | List scans | viewer+ |
| POST | `/api/v1/scans` | Create scan | analyst+ |
| GET | `/api/v1/scans/{id}` | Get scan | viewer+ |
| PUT | `/api/v1/scans/{id}` | Update scan | analyst+ |
| DELETE | `/api/v1/scans/{id}` | Delete scan | org_admin+ |

### Vulnerabilities
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/vulnerabilities` | List vulnerabilities | viewer+ |
| POST | `/api/v1/vulnerabilities` | Create vulnerability | analyst+ |
| GET | `/api/v1/vulnerabilities/{id}` | Get vulnerability | viewer+ |
| PUT | `/api/v1/vulnerabilities/{id}` | Update vulnerability | analyst+ |
| DELETE | `/api/v1/vulnerabilities/{id}` | Delete vulnerability | org_admin+ |

### Findings
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/findings` | List findings | viewer+ |
| POST | `/api/v1/findings` | Create finding | analyst+ |
| GET | `/api/v1/findings/{id}` | Get finding | viewer+ |
| PUT | `/api/v1/findings/{id}` | Update finding | analyst+ |
| DELETE | `/api/v1/findings/{id}` | Delete finding | org_admin+ |

### Reports
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/reports/dashboard` | Dashboard statistics | viewer+ |
| GET | `/api/v1/reports/severity-distribution` | Severity breakdown | viewer+ |
| GET | `/api/v1/reports/vulnerability-trends` | Trend over time | viewer+ |

### Audit Logs
| Method | Endpoint | Description | Required Role |
|--------|----------|-------------|---------------|
| GET | `/api/v1/audit-logs` | List audit logs | org_admin+ |

---

## 👥 User Roles

| Role | Level | Permissions |
|------|-------|-------------|
| **Super Admin** | 4 | Full system access. Manages all organizations. Bypasses RLS. |
| **Org Admin** | 3 | Manages users, assets, scans within their organization. |
| **Analyst** | 2 | Creates/edits scans, vulnerabilities, findings. |
| **Viewer** | 1 | Read-only access to dashboards and reports. |

---

## 🖥️ Frontend Pages

| Page | Description | Access |
|------|-------------|--------|
| Login | JWT authentication with gradient UI | Public |
| Register | Organization + user registration | Public |
| Dashboard | Stats, charts, recent activity | All authenticated |
| Organizations | CRUD organization management | Super Admin |
| Assets | CRUD IT asset management | Analyst+ |
| Scans | Vulnerability scan management | Analyst+ |
| Vulnerabilities | CVE/vulnerability tracking | Analyst+ |
| Findings | Scan results and remediation | Analyst+ |
| Reports | Analytics and severity charts | Viewer+ |
| Audit Logs | Activity history and trail | Org Admin+ |

---

## 🎨 Design Features

- **Dark Mode** — Premium dark theme with optional light mode toggle
- **Glassmorphism** — Frosted glass effects on cards and sidebars
- **Gradient Accents** — Purple-to-blue gradient highlights
- **Micro-Animations** — Smooth transitions, hover effects, loading skeletons
- **Responsive** — Mobile-friendly with collapsible sidebar
- **Charts** — Interactive severity pie charts, trend line charts (Recharts)
- **Modern Typography** — Inter font family

---

## 📄 License

This project is for educational and demonstration purposes, showcasing advanced PostgreSQL Row-Level Security patterns in a real-world multi-tenant application.
