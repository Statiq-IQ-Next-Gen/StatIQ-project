# StatIQ AI — Complete Project Run Guide & Commands

This document contains all terminal commands organized by directory to start every service of the StatIQ AI project.

---

## Architecture & Port Overview

| Service | Directory | Port | Command / Executable |
| :--- | :--- | :--- | :--- |
| **Frontend Web App** | `.` (Root) | `3000` | `npm run dev` |
| **Backend API** | `statiq-ai-backend/` | `4000` | `npm run dev` |
| **MoSPI MCP Server** | `esankhyiki-mcp/` | `8000` | `.\.venv\Scripts\fastmcp run mospi_server.py:mcp --transport http --port 8000` |
| **NextGen FastAPI Engine** | `nextgen-engine/` | `8001` | `.\.venv\Scripts\uvicorn main:app --reload --host 127.0.0.1 --port 8001` |
| **ChromaDB Vector Store** | `nextgen-engine/` | `8003` | `.\.venv\Scripts\chroma run --port 8003` |
| **llama-server (Local Qwen)** | `nextgen-engine/` | `8082` | `.\llama-server.exe -m .\models\qwen2.5-0.5b-instruct-q4_k_m.gguf --host 127.0.0.1 --port 8082` |
| **MySQL Database** | Local Windows Service | `3306` | Local Windows MySQL Service (`MySQL80`) |

---

## Recommended Startup Order

For the full end-to-end system (including RAG, Local AI Tutor, and MoSPI datasets):

1. **Terminal 1**: Local MySQL Service (`:3306`)
2. **Terminal 2**: ChromaDB (`:8003`)
3. **Terminal 3**: llama-server (`:8082`)
4. **Terminal 4**: NextGen FastAPI Engine (`:8001`)
5. **Terminal 5**: MoSPI MCP Server (`:8000`)
6. **Terminal 6**: Backend API (`:4000`)
7. **Terminal 7**: Frontend UI (`:3000`)

---

## Detailed Directory-by-Directory Commands

### 1. Root Directory (`d:\Projects\StatIQ-AI-project`)

#### A. Start Next.js Frontend (Port 3000)
```powershell
cd d:\Projects\StatIQ-AI-project
npm run dev
```
*Accessible at: `http://localhost:3000`*
*Learner Dashboard: `http://localhost:3000/learner`*
*Secure Assessments: `http://localhost:3000/learner/assessments`*

#### B. Database Migration & Schema Helpers (Drizzle ORM for MySQL)
```powershell
cd d:\Projects\StatIQ-AI-project
npm run db:push        # Push current Drizzle schema directly to local MySQL
npm run db:seed        # Seed initial FRAC and assessment dataset
```

#### C. Testing, Linting & Typecheck
```powershell
npm run test           # Vitest test suite (9 test files, 23 tests)
npm run typecheck      # TypeScript verification
npm run lint           # ESLint verification
```

---

### 2. Backend Directory (`d:\Projects\StatIQ-AI-project\statiq-ai-backend`)

#### Start Backend API (Port 4000)
```powershell
cd d:\Projects\StatIQ-AI-project\statiq-ai-backend
npm run dev
```
*(Alternative from root: `npm run dev:backend`)*  
*Accessible at: `http://localhost:4000`*

---

### 3. NextGen AI Engine (`d:\Projects\StatIQ-AI-project\nextgen-engine`)

This directory contains three core AI services:

#### Service 3A: ChromaDB Vector Database (Port 8003)
Must be running for RAG retrieval and MoSPI knowledge lookups:
```powershell
cd d:\Projects\StatIQ-AI-project\nextgen-engine
.\.venv\Scripts\chroma run --port 8003
```

#### Service 3B: llama-server — Local Qwen Model (Port 8082)
Runs the self-hosted GGUF language model completely offline:
```powershell
cd d:\Projects\StatIQ-AI-project\nextgen-engine
.\llama-server.exe -m .\models\qwen2.5-0.5b-instruct-q4_k_m.gguf --host 127.0.0.1 --port 8082
```

#### Service 3C: NextGen FastAPI Engine (Port 8001)
Provides live recommendations, competency gap evaluation, and the local AI Tutor proxy:
```powershell
cd d:\Projects\StatIQ-AI-project\nextgen-engine
.\.venv\Scripts\uvicorn main:app --reload --host 127.0.0.1 --port 8001
```
*Swagger API Docs: `http://127.0.0.1:8001/docs`*

#### Service 3D: RAG Ingestion Pipeline (Run whenever new PDFs/Docs are added)
Ingests MoSPI documents from `knowledge/mospi/raw/` into ChromaDB:
```powershell
cd d:\Projects\StatIQ-AI-project\nextgen-engine
.\.venv\Scripts\python.exe rag/ingest_mospi.py
```

---

### 4. MoSPI eSankhyiki MCP Server (`d:\Projects\StatIQ-AI-project\esankhyiki-mcp`)

Runs the FastMCP protocol server exposing MoSPI macro indicators, catalogs, and indicators:
```powershell
cd d:\Projects\StatIQ-AI-project\esankhyiki-mcp
.\.venv\Scripts\fastmcp run mospi_server.py:mcp --transport http --port 8000
```

---

## Stopping / Killing Any Running Port in PowerShell

```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort <PORT>).OwningProcess -Force
```

Examples:
```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort 8082).OwningProcess -Force
Stop-Process -Id (Get-NetTCPConnection -LocalPort 8001).OwningProcess -Force
Stop-Process -Id (Get-NetTCPConnection -LocalPort 8003).OwningProcess -Force
Stop-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess -Force
Stop-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess -Force
Stop-Process -Id (Get-NetTCPConnection -LocalPort 4000).OwningProcess -Force
```
