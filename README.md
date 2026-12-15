# Workflow Workspace

A personal workspace for tracking the work that goes into a stronger CV: skills and courses, tasks, job applications, PDF documents, project files, and free-form notes. Each account keeps its own data in PostgreSQL.

The backend is Java and Spring Boot. The frontend is React. Authentication is JWT, and uploaded files are stored in the database rather than on disk.

## What you can do

- Register, sign in, and reset a forgotten password.
- Record skills with a level, and track lessons as not started, in progress, or completed.
- Keep tasks with status, priority, filters, and search.
- Save job applications together with notes about what the role asks for.
- Upload, rename, replace, download, and delete PDF documents.
- Keep projects and their files. Text files open in an editor; binary files can be downloaded. Folders can be uploaded from the computer.
- Write notes that are not tied to a skill, task, or application.
- Search across the workspace and see open work on the dashboard.

## Run with Docker (one command)

Builds Postgres, the Spring Boot API, and the React UI, then serves everything on port 80:

```powershell
docker compose up --build
```

Open http://localhost

Optional environment variables (create a `.env` next to `docker-compose.yml` if you want):

| Variable | Default | Purpose |
| --- | --- | --- |
| `WEB_PORT` | `80` | Host port for the UI |
| `DATABASE_PASSWORD` | `workflow` | Postgres password |
| `JWT_SECRET` | built-in demo secret | Must be at least 32 characters |
| `CORS_ORIGINS` | `http://localhost,http://localhost:80` | Allowed browser origins |

Stop and remove containers:

```powershell
docker compose down
```

## Run it locally (dev)

Postgres only on port 5433 (avoids colliding with a local Postgres on 5432):

```powershell
docker compose -f docker-compose.dev.yml up -d
```

Backend at http://localhost:8080:

```powershell
cd backend
mvn spring-boot:run
```

Frontend at http://localhost:5173:

```powershell
cd frontend
npm install
npm run dev
```
