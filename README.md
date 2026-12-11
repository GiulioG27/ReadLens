# ReadLens: an AI Assisted Reading Tool

An inline reading assistant for Italian readers of English texts. Select a word, expression, or passage and receive a contextually accurate LLM-generated explanation without leaving the text.

Master's thesis project in Computer Engineering at Politecnico di Torino. [Read the thesis and user study on WebThesis](https://webthesis.biblio.polito.it/42578/).

Interactions follow a two-level structure:

- **Level 1** — a single-line translation or contextual synonym shown inline beneath the selection
  <img width="902" height="300" alt="image" src="https://github.com/user-attachments/assets/7788a7e3-03a2-429e-8f0c-f0f9fc59de65" />

- **Level 2** — an expanded inline panel with follow-up exploration questions about the selection
  <img width="1918" height="907" alt="image" src="https://github.com/user-attachments/assets/6ced1a80-4ba5-403b-8e11-97d8543914be" />


Every completed interaction is saved as an annotation linked to the word's position in the text and accessible in future sessions.

## Tech stack

- **Backend**: Node.js + Express + TypeScript
- **Frontend**: React + TypeScript + Vite
- **Database**: PostgreSQL
- **ORM**: Prisma v7
- **LLM**: OpenAI API (gpt-4o-mini)

## Prerequisites

You need the following installed on your machine before anything else:

| Prerequisite | Version | Notes |
|---|---|---|
| [Node.js](https://nodejs.org/) | ≥ 18 | Includes npm |
| [PostgreSQL](https://www.postgresql.org/download/) | ≥ 14 | Must be running locally |
| OpenAI API key | — | [Get one here](https://platform.openai.com/api-keys) |

**Installing PostgreSQL**:
- **macOS**: `brew install postgresql@16 && brew services start postgresql@16`
- **Windows**: Use the [official installer](https://www.postgresql.org/download/windows/) or `choco install postgresql`
- **Linux**: `sudo apt install postgresql && sudo service postgresql start`

> **Prisma** is not a separate install — it comes as an npm package and is set up automatically in the steps below.

## Setup

### 1. Clone and install dependencies

```bash
git clone https://github.com/GiulioG27/AI-reading-assistant.git ReadLens
cd ReadLens
npm install
```

### 2. Configure environment variables

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and fill in the values:

```env
PORT=                        # optional, defaults to 3001
OPENAI_API_KEY=              # your OpenAI API key
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/readingtool"
```

Replace `USER` and `PASSWORD` with your PostgreSQL credentials. The default superuser on most installs is `postgres`.

### 3. Create the database

```bash
createdb readingtool
```

Or via `psql`:

```sql
CREATE DATABASE readingtool;
```

### 4. Run database migrations

This creates all the tables and generates the Prisma client:

```bash
cd backend
npx prisma migrate dev --name init
cd ..
```

## Running in development

Open two terminals from the project root:

```bash
# Terminal 1 — backend (port 3001)
npm run dev:backend

# Terminal 2 — frontend (port 5173)
npm run dev:client
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENAI_API_KEY` | Yes | — | OpenAI API key |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `PORT` | No | `3001` | Backend server port |

## Useful Prisma commands

```bash
cd backend

# Apply new migrations after editing schema.prisma
npx prisma migrate dev --name <description>

# Regenerate client only (no migration)
npx prisma generate

# Open database GUI
npx prisma studio
```

## Project structure

```
backend/src/
├── index.ts               # Express server entry point
├── db.ts                  # Prisma client
├── router.ts              # Route definitions
├── controllers/
├── services/
├── repositories/
├── domain/                # Types and classification logic
└── llm/                   # OpenAI client and prompts

client/src/
├── App.tsx
├── components/
│   ├── Reader.tsx         # Main text reader
│   ├── SelectionPopover.tsx
│   ├── AnnotationNote.tsx
│   └── LevelTwoPanel/     # Expanded inline panel
├── hooks/
└── data/                  # Sample reading texts
```
