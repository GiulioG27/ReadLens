# AI Assisted Reading Tool

## Overview

An inline reading assistant for Italian readers of English texts. The user selects a word, expression, or passage and receives a contextually accurate LLM-generated explanation without leaving the text.

The interaction is structured in two levels:

- **Level 1** — immediate response: a single-line translation or contextual synonym, shown inline beneath the selection
- **Level 2** — expanded inline panel: the selection is automatically classified into one of five categories (vocabulary, idiomatic expression, verbal/phrasal form, cultural/conceptual reference, confusing passage), which determines the suggested prompts shown to the user

The panel has two modes: **Comprensione** (comprehension) for exploration questions, and **Esercitati** (practice) for interactive exercises with LLM-generated feedback. Every completed interaction is saved as an annotation linked to the word's position in the text and is accessible in future sessions. The tool also tracks analytics events for a deployment study.

## Stack

- **Backend**: Node.js + Express + TypeScript (`backend/`)
- **Frontend**: React + TypeScript + Vite (`client/`)
- **Database**: PostgreSQL — database name `readingtool`
- **ORM**: Prisma (v7) — schema at `backend/prisma/schema.prisma`, generated client at `backend/src/generated/prisma/`
- **LLM**: OpenAI API (model `gpt-4o-mini`)
- **Package manager**: npm workspaces (root `package.json`)

## Commands

```bash
# Install all dependencies
npm install

# Run backend (tsx --watch, port 3001)
npm run dev:backend

# Run client (Vite, port 5173)
npm run dev:client

# Build
npm run build --workspace=backend
npm run build --workspace=client
```

## Prisma

```bash
# After changing backend/prisma/schema.prisma:
cd backend
npx prisma migrate dev --name <description>   # applies migration + regenerates client
npx prisma generate                            # regenerate client only (no migration)
npx prisma studio                              # open database GUI
```

The Prisma config lives in `backend/prisma.config.ts`. The `DATABASE_URL` env var must be set in `backend/.env`.

## Documentation

Always use **Context7 MCP** to fetch up-to-date documentation before writing or editing code that involves a library, framework, or API (Express, React, Vite, TypeScript, etc.).

Steps:

1. Call `resolve-library-id` with the library name
2. Call `query-docs` with the resolved ID and the specific question
