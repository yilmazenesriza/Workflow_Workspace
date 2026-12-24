# Workflow Workspace

[![Java](https://img.shields.io/badge/Java-21-orange)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.1-brightgreen)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61dafb)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)](https://www.postgresql.org/)
[![License](https://img.shields.io/badge/License-None-lightgrey)](#12-license)

Personal learning and career workspace: track skills, courses, tasks, job applications, PDF and image documents, project files, and free-form notes. Each account’s data is isolated in PostgreSQL behind a JWT-secured Spring Boot API and a React SPA.

**Suggested GitHub description:** Personal workspace for skills, courses, tasks, job applications, documents, projects, and notes — Spring Boot + React + PostgreSQL.

**Suggested topics:** `spring-boot`, `react`, `postgresql`, `jwt`, `personal-productivity`, `job-tracker`, `learning-tracker`, `docker-compose`

---

## 1. Project Overview

Preparing a stronger CV usually means juggling skills to improve, courses in progress, open tasks, job applications, certificates as PDFs, side-project files, and scattered notes. This application keeps that work in one private workspace per user.

**Problem it solves:** Fragmented tracking across notes apps, spreadsheets, and local folders when preparing for jobs and learning.

**What it provides today:**

- Account registration, login, and password reset
- Skills with a 0–100 level, plus linked courses/lessons with progress
- Tasks with status, priority, due date, filters, and search
- Job applications with company, role, status pipeline, criteria, and notes
- PDF and image document upload, rename, replace, download, and delete (files stored in the database)
- Projects with an in-app file tree (text editing, binary download, folder upload)
- Free-form rich-text notes with optional skill links and pagination
- Cross-workspace search and a dashboard of open work

The UI language is Turkish; this README is English for GitHub discoverability.

---

## 2. Technologies & Tools

### Backend

| Technology | Version / note |
| --- | --- |
| Java | 21 |
| Spring Boot | 4.1.1 (`spring-boot-starter-webmvc`, Data JPA, Security, Validation, Mail) |
| JWT | JJWT 0.12.6 |
| Password hashing | BCrypt (Spring Security) |
| Build | Maven (via Spring Boot parent) |

### Frontend

| Technology | Version / note |
| --- | --- |
| React | 19.2 |
| React Router | 7.9 |
| Vite | 7.2 |
| UI | Custom CSS (no component library) |
| Rich notes | Custom `contentEditable` editor (`RichText.jsx`) |

### Database

| Technology | Version / note |
| --- | --- |
| PostgreSQL | 16 (Docker image `postgres:16`) |
| Schema | Hibernate `ddl-auto: update` |

### Infrastructure

| Technology | Version / note |
| --- | --- |
| Docker Compose | App stack + optional DB-only compose for local dev |
| Nginx | 1.27-alpine (serves SPA, proxies `/api/` to the backend) |
| Backend image | `maven:3.9-eclipse-temurin-21` build → `eclipse-temurin:21-jre` |
| Frontend image | `node:22-alpine` build → Nginx |

---

## 3. Features

- **Authentication:** Register, login, JWT Bearer sessions, forgot/reset password (reset token can be emailed via SMTP when configured, or exposed in the API response for local use when `EXPOSE_RESET_TOKEN=true`)
- **Dashboard:** Counts for skills, learning in progress, open/done tasks, applications, documents, projects, and notes; lists upcoming open tasks and active courses
- **Skills:** CRUD with name, category, level (0–100), and notes
- **Courses / lessons (`Dersler/Kurslar`):** CRUD with optional skill link, source, URL, progress, and status (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`)
- **Tasks:** CRUD with status (`TODO`, `IN_PROGRESS`, `DONE`), priority (`LOW`, `MEDIUM`, `HIGH`), due date; results default filter is **Yapılacak** (`TODO`)
- **Job applications:** CRUD with company, role, location, URL, status (`SAVED` → `APPLIED` → `INTERVIEW` → `OFFER` / `REJECTED`), applied date, criteria, and notes
- **Documents:** PDF, JPG, PNG, GIF, and WEBP uploads (max 25 MB request size); rename, replace file, inline view or download, delete; binary content stored in PostgreSQL
- **Projects:** Project CRUD; nested files and directories; create text files, upload files or folder trees, edit text in the browser, download binaries
- **Notes:** Rich-text editor (bold, italic, colors, lists, code, links, font size); optional skill link or unlinked notes; results paginated at 10 notes per page; client-side search over all notes then paginate matches
- **Search:** Query length ≥ 2; up to 20 hits per entity group (skills, learning, tasks, jobs, documents, projects, project files, notes)
- **Multi-tenancy:** All domain records are owned by the authenticated user

---

## 4. Architecture

```mermaid
flowchart LR
  Browser["Browser React SPA"]
  Nginx["Nginx :80"]
  API["Spring Boot API :8080"]
  DB[(PostgreSQL 16)]

  Browser --> Nginx
  Nginx -->|"static assets"| Browser
  Nginx -->|"/api/* proxy"| API
  API --> DB
```

**Layers**

| Layer | Responsibility |
| --- | --- |
| **Frontend** | React pages under `frontend/src/pages`, shared UI/auth/API helpers; Vite proxies `/api` to `localhost:8080` in development |
| **API** | Package-per-domain controllers and services under `com.workflow.*`; JWT filter + Spring Security; CORS from `app.cors-origins` |
| **Persistence** | Spring Data JPA repositories; entities implement ownership via `OwnedEntity` / `owner_id` |
| **Storage** | Document and project file bytes live in the database (not on the host filesystem) |

**Request flow (Compose):** browser → Nginx → Spring Boot → PostgreSQL. Auth endpoints under `/api/auth/register|login|forgot-password|reset-password` are public; everything else requires `Authorization: Bearer <token>`.

---

## 5. Project Structure

```text
Workflow_Project/
├── .env.example                 # Sample Compose / app env vars
├── .gitignore
├── docker-compose.yml           # Postgres + backend + frontend (default)
├── docker-compose.dev.yml       # Postgres only (host port 5433)
├── docker-compose.prod.yml      # Includes docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/workflow/
│       │   ├── WorkflowApplication.java
│       │   ├── auth/            # Register, login, password reset
│       │   ├── user/            # UserAccount entity
│       │   ├── config/          # Security, JWT, CORS, AppProperties
│       │   ├── common/          # ApiErrors, OwnedEntity
│       │   ├── skill/           # Skills + learning items
│       │   ├── task/
│       │   ├── job/
│       │   ├── document/        # PDF and image documents
│       │   ├── project/         # Projects + project files
│       │   ├── note/
│       │   └── search/          # Dashboard + search
│       └── resources/application.yml
└── frontend/
    ├── Dockerfile
    ├── nginx.conf               # SPA + /api proxy
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx              # Routes
        ├── api.js               # fetch helper + JWT storage
        ├── auth.jsx
        ├── labels.js            # Status/priority labels (TR)
        ├── styles.css
        ├── components/          # Layout, RichText, ui
        └── pages/               # Feature screens
```

Generated folders such as `backend/target/`, `frontend/node_modules/`, and `frontend/dist/` are gitignored and omitted above.

---

## 6. Installation & Setup

### Prerequisites

| Tool | Used for |
| --- | --- |
| **Docker** + **Docker Compose** | Recommended full stack (and DB-only local mode) |
| **JDK 21** + **Maven 3.9+** | Local backend only |
| **Node.js 22+** (npm) | Local frontend only |

### Option A — Docker Compose (recommended)

From the repository root:

```bash
docker compose up --build
```

Open [http://localhost](http://localhost) (or `http://localhost:${WEB_PORT}`).

### Option B — Local development

1. Start PostgreSQL on host port **5433**:

```bash
docker compose -f docker-compose.dev.yml up -d
```

2. Backend (defaults match `application.yml`: DB on `localhost:5433`, API on `8080`):

```bash
cd backend
mvn spring-boot:run
```

3. Frontend (Vite on `5173`, proxies `/api` → `8080`):

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

---

## 7. Configuration

Environment variables are read by Compose and/or Spring (`application.yml`). Copy `.env.example` to `.env` next to `docker-compose.yml` if you want overrides (`.env` is gitignored).

| Variable | Default | Purpose |
| --- | --- | --- |
| `WEB_PORT` | `80` | Host port mapped to the frontend container |
| `DATABASE_URL` | `jdbc:postgresql://localhost:5433/workflow` (local) / `jdbc:postgresql://db:5432/workflow` (Compose) | JDBC URL |
| `DATABASE_USER` | `workflow` | DB user |
| `DATABASE_PASSWORD` | `workflow` | DB password |
| `PORT` | `8080` | Spring Boot server port |
| `JWT_SECRET` | demo placeholder (≥ 32 characters required in practice) | HMAC signing key |
| `JWT_EXPIRATION_MS` | `86400000` (24h) | Access token lifetime |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:4173,http://localhost` (app defaults); Compose sets `http://localhost,http://localhost:80` | Comma-separated allowed origins |
| `EXPOSE_RESET_TOKEN` | `true` | When true and mail is not sent, forgot-password may return `resetToken` in JSON for local testing |
| `MAIL_FROM` | `noreply@localhost` | From address when SMTP is configured |
| `VITE_API_URL` | empty (same-origin / Vite proxy) | Optional absolute API base for the frontend build |

**Password reset / mail:** `spring-boot-starter-mail` is on the classpath. There is no `spring.mail.host` in `application.yml` by default, so email sending is inactive until you configure Spring Mail (for example `SPRING_MAIL_HOST` and related Spring Boot mail properties). With `EXPOSE_RESET_TOKEN=true`, local reset still works via the token in the forgot-password response when mail is not sent.

**Do not commit real secrets.** Rotate `JWT_SECRET` and `DATABASE_PASSWORD` before any shared or production deployment.

---

## 8. Running the Application

### Compose (UI + API + DB)

```bash
docker compose up --build
# stop:
docker compose down
```

- UI: `http://localhost` (port `WEB_PORT`)
- API (internal): `backend:8080`; reached from the browser as `/api/...` through Nginx

### Local processes

```bash
# terminal 1 — database
docker compose -f docker-compose.dev.yml up -d

# terminal 2 — API
cd backend && mvn spring-boot:run

# terminal 3 — UI
cd frontend && npm install && npm run dev
```

### Production-oriented frontend build (host)

```bash
cd frontend
npm ci
npm run build
npm run preview
```

`docker-compose.prod.yml` simply includes `docker-compose.yml` for older scripts; prefer `docker compose up --build`.

---

## 9. API Documentation

Base path: `/api`. Authenticated routes need:

```http
Authorization: Bearer <jwt>
```

JSON error bodies typically use `{"message":"..."}` (Turkish messages from the API).

### Auth — `/api/auth`

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | No | Login |
| POST | `/api/auth/forgot-password` | No | Start password reset |
| POST | `/api/auth/reset-password` | No | Complete password reset |
| GET | `/api/auth/me` | Yes | Current user |

**Register / login request**

```json
{
  "fullName": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "password1"
}
```

(`fullName` only on register; password min length 8.)

**Auth response**

```json
{
  "token": "<jwt>",
  "user": { "id": 1, "fullName": "Ada Lovelace", "email": "ada@example.com" }
}
```

**Forgot-password response (shape)**

```json
{
  "message": "Hesap varsa sıfırlama bilgisi hazırlandı.",
  "resetToken": null
}
```

When `EXPOSE_RESET_TOKEN=true` and mail was not sent, `resetToken` may be a UUID string for local reset.

### Domain CRUD (all require auth)

| Resource | Methods | Path prefix | Notes |
| --- | --- | --- | --- |
| Skills | GET, POST, PUT, DELETE | `/api/skills`, `/api/skills/{id}` | Level 0–100 |
| Learning | GET, POST, PUT, DELETE | `/api/learning`, `/api/learning/{id}` | Optional `?skillId=` on GET |
| Tasks | GET, POST, PUT, DELETE | `/api/tasks`, `/api/tasks/{id}` | |
| Jobs | GET, POST, PUT, DELETE | `/api/jobs`, `/api/jobs/{id}` | |
| Notes | GET, POST, PUT, DELETE | `/api/notes`, `/api/notes/{id}` | Optional `skillId` on create/update; optional `?skillId=` on GET; content may be HTML from the rich editor |
| Documents | GET, POST, PUT, DELETE | `/api/documents`… | Multipart PDF or image upload; see below |
| Projects | GET, POST, PUT, DELETE | `/api/projects`… | Plus file sub-routes |

**Example — create task**

```http
POST /api/tasks
Content-Type: application/json
Authorization: Bearer <jwt>

{
  "title": "Update CV",
  "description": "Add latest projects",
  "status": "TODO",
  "priority": "HIGH",
  "dueDate": "2026-12-31"
}
```

**Example — upload PDF or image**

```http
POST /api/documents
Authorization: Bearer <jwt>
Content-Type: multipart/form-data

name=Certificate
file=<pdf bytes>
```

| Method | Path | Description |
| --- | --- | --- |
| PUT | `/api/documents/{id}` | Rename (`{"name":"..."}`) |
| PUT | `/api/documents/{id}/file` | Replace PDF or image (`file` part) |
| GET | `/api/documents/{id}/file?download=false` | Inline or attachment PDF or image |
| DELETE | `/api/documents/{id}` | Delete |

**Project files**

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/projects/{id}/files` | List files |
| POST | `/api/projects/{id}/files` | Create text file or directory (JSON) |
| POST | `/api/projects/{id}/files/upload` | Multipart upload (`file`, optional `parentId`, `relativePath`) |
| GET | `/api/projects/{id}/files/{fileId}/raw` | Download/raw bytes |
| PUT | `/api/projects/{id}/files/{fileId}` | Rename / update text content |
| DELETE | `/api/projects/{id}/files/{fileId}` | Delete file or directory |

### Workspace

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/dashboard` | Aggregated counts and previews |
| GET | `/api/search?q=` | Cross-entity search (`q` length &lt; 2 → empty groups) |

---

## 10. Screenshots / Demo

Captured from a local Docker run with sample account `screenshots@workflow.local` (Demo User). Images live under [`docs/screenshots/`](docs/screenshots/).

### Authentication

| Login | Register |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Register](docs/screenshots/02-register.png) |

### Workspace

![Dashboard](docs/screenshots/03-dashboard.png)

*Overview with skill averages, open tasks, and courses in progress.*

| Skills | Courses |
| --- | --- |
| ![Skills](docs/screenshots/04-skills.png) | ![Learning](docs/screenshots/05-learning.png) |

| Tasks (default: Yapılacak) | Job applications |
| --- | --- |
| ![Tasks](docs/screenshots/06-tasks.png) | ![Jobs](docs/screenshots/07-jobs.png) |

| Documents (PDF and images) | Projects + file editor |
| --- | --- |
| ![Documents](docs/screenshots/08-documents.png) | ![Projects](docs/screenshots/09-projects.png) |

| Notes (paginated results) | Notes rich editor |
| --- | --- |
| ![Notes list](docs/screenshots/10-notes.png) | ![Notes editor](docs/screenshots/11-notes-editor.png) |

![Search](docs/screenshots/12-search.png)

*Cross-workspace search for “Java” returning skills and applications.*

---

## 11. Future Improvements

Based on the current codebase (not implemented):

- **Automated tests:** No unit/integration test suite is present in the repo today
- **Production mail:** Document and wire a real SMTP profile; keep `EXPOSE_RESET_TOKEN=false` outside local use
- **Stronger secrets management:** Require non-default `JWT_SECRET` / DB password at startup in non-dev profiles
- **Migrations:** Replace Hibernate `ddl-auto: update` with Flyway/Liquibase for controlled schema changes
- **Object storage:** Large PDFs and project binaries currently inflate the database; external blob storage would scale better
- **API docs:** OpenAPI/Swagger is not configured
- **Internationalization:** UI strings are Turkish-only
- **CI:** No GitHub Actions (or similar) workflow is defined in the tree inspected for this README

---

## 12. License

No `LICENSE` file is present in this repository. The project currently has **no declared open-source license**.

**Suggestion (not applied):** Choose and add an OSI license such as **MIT** or **Apache-2.0** if you intend to publish the source for reuse. Until then, default copyright rules apply—clarify usage terms before third parties redistribute the code.
