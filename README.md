# NATA Chatbot

A public chatbot for NATA (National Aptitude Test in Architecture) — answers questions using website content and FAQs via RAG (retrieval-augmented generation).

This repo is a **Bun + Turborepo monorepo** with:

| App | Path | What it does |
| --- | --- | --- |
| **Client** | `apps/client` | React + Vite chat UI |
| **Server** | `apps/server` | Hono API, AI agents, RAG, Prisma |

---

## What you need before starting

Install these first:

1. **[Bun](https://bun.sh/)** `1.3.1+` (package manager and runtime)
2. **[Git](https://git-scm.com/)**
3. **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** (for Redis + Qdrant)
4. A **[Google AI (Gemini) API key](https://aistudio.google.com/apikey)**
5. **[MongoDB Community](https://www.mongodb.com/try/download/community)** installed locally + **[MongoDB Compass](https://www.mongodb.com/products/tools/compass)** (or Atlas — see below)

Optional but useful: a code editor like [VS Code](https://code.visualstudio.com/) or Cursor.

> **Prisma + local Mongo:** Prisma needs MongoDB to run as a **replica set**. A default Windows install is standalone and will error on chat session create until you enable a single-node replica set (steps below). Compass still works the same afterward.

### Install Bun

**macOS / Linux:**

```bash
curl -fsSL https://bun.sh/install | bash
```

**Windows (PowerShell):**

```powershell
powershell -c "irm bun.sh/install.ps1 | iex"
```

Then confirm:

```bash
bun --version
```

---

## Quick start (local development)

### 1. Clone the repo

```bash
git clone <your-repo-url> nata-chatbot
cd nata-chatbot
```

### 2. Install dependencies

From the **repo root**:

```bash
bun install
```

### 3. Enable a replica set on local MongoDB (Windows)

Everyone on the team uses a locally installed MongoDB + Compass. Do this **once** per machine — Compass keeps working after.

1. Open **Services** (`Win + R` → `services.msc`) and stop **MongoDB Server** (`MongoDB`).
2. Edit the Mongo config (usually `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg`) as Administrator. Under `replication:` add:

```yaml
replication:
  replSetName: rs0
```

If `replication:` is missing, add that whole block at the bottom of the file.

3. Start **MongoDB Server** again from Services.
4. Open **mongosh** (or Compass → Open MongoDB shell) and run:

```javascript
rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })
```

5. Check it worked:

```javascript
rs.status().myState
```

That should print `1` (PRIMARY). In Compass, connect with:

`mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true`

### 4. Start Redis and Qdrant (Docker)

In a terminal (Docker must be running):

```bash
docker run -d --name nata-redis -p 6379:6379 redis:7

docker run -d --name nata-qdrant -p 6333:6333 -p 6334:6334 qdrant/qdrant:latest
```

Check they are up:

```bash
docker ps
```

> **Already have Redis/Qdrant?** Skip this and point your `.env` at those URLs instead.

### 5. Create environment files

Copy the example files, then edit them with your real values.

**Server** (`apps/server/.env`):

```bash
cp apps/server/.env.example apps/server/.env
```

**Client** (`apps/client/.env`):

```bash
cp apps/client/.env.example apps/client/.env
```

On Windows PowerShell you can use:

```powershell
Copy-Item apps\server\.env.example apps\server\.env
Copy-Item apps\client\.env.example apps\client\.env
```

Open each `.env` and fill in the placeholders (see [Environment variables](#environment-variables) below). At minimum you must set:

- `GOOGLE_GENERATIVE_AI_API_KEY`
- `DATABASE_URL` — use the local replica-set URL from `.env.example` (already includes `replicaSet=rs0`)

### 6. Set up the database

```bash
cd apps/server
bun run db:generate
bun run db:push
cd ../..
```

- `db:generate` — creates the Prisma client
- `db:push` — syncs the schema to MongoDB (no migration files needed for local setup)

You should then see the `nata-chatbot` database in Compass.

### 7. Load knowledge into Qdrant (embeddings)

The chatbot needs FAQ + website text embedded into Qdrant **once** before chat will answer well:

```bash
cd apps/server
bun run generate:embeddings
cd ../..
```

To wipe the collection and rebuild from scratch:

```bash
cd apps/server
bun run generate:embeddings -- --reset
cd ../..
```

This uses your Gemini API key and may take a few minutes the first time.

### 8. Run the apps

From the **repo root**:

```bash
bun run dev
```

This starts both client and server via Turborepo.

Then open:

- **Chat UI:** [http://localhost:5173](http://localhost:5173)
- **API:** [http://localhost:4000/chatbot/api](http://localhost:4000/chatbot/api)

You should see a server log like `server started at http://localhost:4000`.

---

## Environment variables

### Server — `apps/server/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development`, `production`, or `test`. Default behavior assumes local if unset. Rate limits are **skipped** when `development`. |
| `PORT` | No | API port. Default: `4000`. |
| `CORS_ORIGIN` | Yes | Exact origin of the client, e.g. `http://localhost:5173`. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes | Gemini API key for chat + embeddings. |
| `DATABASE_URL` | Yes | MongoDB connection string. Local Mongo needs a replica set (`?replicaSet=rs0&directConnection=true`). |
| `REDIS_URL` | Yes | Redis URL, e.g. `redis://127.0.0.1:6379`. |
| `QDRANT_URL` | Yes | Qdrant REST URL, e.g. `http://127.0.0.1:6333`. |
| `QDRANT_API_KEY` | Yes | Qdrant API key. For local Docker without auth, any non-empty string works (e.g. `local-dev-key`). |
| `QDRANT_COLLECTION_NAME` | Yes | Collection name, e.g. `nata-chatbot`. |
| `EMBEDDING_MODEL` | No | Default: `gemini-embedding-001`. |
| `EMBEDDING_DIMENSIONS` | Yes | Vector size (must match the Qdrant collection). Example: `768`. |
| `RATE_LIMIT_WINDOW_MS` | No | Rate-limit window in ms. Default: `3600000` (1 hour). |
| `RATE_LIMIT_MAX_REQUESTS` | No | Max requests per window. Default: `25`. |

See `apps/server/.env.example` for a full template.

### Client — `apps/client/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Recommended | Backend origin, e.g. `http://localhost:4000`. |

See `apps/client/.env.example` for a full template.

> Never commit real `.env` files. They are gitignored. Only commit the `.env.example` templates.

---

## Project structure

```
nata-chatbot/
├── apps/
│   ├── client/          # React + Vite frontend
│   └── server/          # Hono API + agents + Prisma
│       ├── prisma/      # Database schema
│       ├── scripts/     # Embedding generation, build
│       └── src/
│           ├── agent/   # Chat / router agents
│           ├── app/     # HTTP routes (public chat, RAG)
│           └── data/    # Website markdown + FAQ JSON
├── packages/
│   └── config/          # Shared ESLint / TS / Prettier config
├── docker-compose.yaml  # Production-style deploy (Traefik + images)
├── package.json         # Root workspace scripts
└── turbo.json
```

---

## Useful commands

Run from the **repo root** unless noted.

| Command | What it does |
| --- | --- |
| `bun install` | Install all workspace dependencies |
| `bun run dev` | Start client + server in watch mode |
| `bun run lint` | Lint the monorepo |
| `bun run format` | Format with Prettier |
| `bun run typecheck` | TypeScript check |
| `bun run build:server` | Build the server |
| `bun run build:client` | Build the client (SPA + embed) |

**Server-only** (from `apps/server`):

| Command | What it does |
| --- | --- |
| `bun run db:generate` | Generate Prisma client |
| `bun run db:push` | Push schema to MongoDB |
| `bun run generate:embeddings` | Embed FAQs + website docs into Qdrant |
| `bun run test` | Run Vitest tests |

---

## Getting API keys & services

### Google Gemini

1. Go to [Google AI Studio](https://aistudio.google.com/apikey)
2. Create an API key
3. Paste it into `GOOGLE_GENERATIVE_AI_API_KEY`

### MongoDB Atlas (free tier)

1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a database user
3. Allow network access (for local dev, `0.0.0.0/0` is fine; tighten later for production)
4. Copy the connection string into `DATABASE_URL` (replace `<password>` and pick a DB name like `nata-chatbot`)

### Qdrant Cloud (optional alternative to Docker)

1. Sign up at [Qdrant Cloud](https://cloud.qdrant.io/)
2. Create a cluster and copy the URL + API key into `QDRANT_URL` / `QDRANT_API_KEY`
3. Run `bun run generate:embeddings` from `apps/server`

---

## Troubleshooting

**`bun: command not found`**  
Restart the terminal after installing Bun, or reopen your shell profile. On Windows, open a new PowerShell window.

**Server crashes on start complaining about env vars**  
Make sure `apps/server/.env` exists (not only `.env.example`) and every required variable is non-empty. Re-check the table above.

**CORS errors in the browser**  
`CORS_ORIGIN` must exactly match the client URL, including protocol and port (`http://localhost:5173`).

**Chat answers are empty / RAG finds nothing**  
You probably skipped embeddings. Run `bun run generate:embeddings` from `apps/server`. Confirm Qdrant is running (`http://127.0.0.1:6333/dashboard` for local Docker).

**Redis connection errors**  
Even in development (where rate limiting is skipped), Redis must be reachable. Start the Redis container from step 4, or fix `REDIS_URL`.

**MongoDB / Prisma errors**  
Confirm `DATABASE_URL` is correct, then re-run `bun run db:generate` and `bun run db:push` from `apps/server`.

**`Prisma needs to perform transactions, which requires your MongoDB server to be run as a replica set`**  
Default Windows MongoDB is standalone. Prisma needs a single-node replica set for writes (including creating a chat session). Compass is fine — you’re not switching away from local Mongo.

1. Stop **MongoDB Server** in Services.
2. Edit `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg` (as Admin) and set:

```yaml
replication:
  replSetName: rs0
```

3. Start MongoDB again, then in **mongosh** or the Compass shell:

```javascript
rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] })
rs.status().myState // should be 1
```

4. Set `DATABASE_URL=mongodb://127.0.0.1:27017/nata-chatbot?replicaSet=rs0&directConnection=true` and reconnect Compass with the same URI (without the db name is fine).

You only need to `rs.initiate(...)` once. After that, restarting the MongoDB service keeps the replica set.

**Port already in use**  
Change `PORT` in the server `.env`, or stop whatever is using `4000` / `5173` / `6379` / `6333`.

**Embedding dimension mismatch**  
`EMBEDDING_DIMENSIONS` must match the existing Qdrant collection. If you change it, recreate the collection with `bun run generate:embeddings -- --reset`.

---

## Production note

`docker-compose.yaml` at the repo root is oriented toward deployed images + Traefik (not the simplest local setup). For day-to-day development, prefer the Docker `run` commands and `bun run dev` flow above.

---

## License

Private / internal project unless otherwise stated by the maintainers.
