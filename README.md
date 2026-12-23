# TECAGRO

Plataforma de inteligência agrícola para Angola e mercados africanos.

O TECAGRO ajuda a tomar decisões no campo com base em dados reais: localização exacta do terreno, previsão meteorológica, necessidade de rega, janelas de pulverização, risco de calor e de doenças fúngicas, e visualização de NDVI por satélite. As operações do campo (parcelas, colheitas, pós-colheita, stock/mercado e equipa) também estão integradas, mas a ênfase do produto é a inteligência agrícola.

## Repositório

- GitHub: https://github.com/tIILUNGI/TechAgro.git
- Branch principal: `main`

## O que o produto faz hoje

### Inteligência agrícola (destaque)
- **Visão geral** (`/dashboard`): resumo do dia para o local/parcela seleccionada (tempo real, rega, pulverização, risco fúngico, calor, alertas, plano de acção e previsão de 7 dias).
- **Assistente agronómico** (`/intelligence`): cálculo por localização/cultura/data de plantio/área com:
  - previsão e condições actuais reais (Open-Meteo, ET0 FAO, humidade do solo 0-7 cm);
  - coeficientes de cultura FAO-56 (Kc por fase) para várias culturas;
  - necessidade de rega (mm e m³/ha), balanço hídrico de 7 dias;
  - janelas de pulverização (vento, rajadas, chuva, temperatura, humidade);
  - risco fúngico (horas consecutivas favoráveis) e stress por calor (limiar por cultura);
  - fontes e limitações mostradas na interface.
- **Mapa e localização** (`/farms`): GPS do dispositivo com precisão ao vivo e círculo de exactidão, pesquisa de locais (Nominatim/OpenStreetMap), coordenadas manuais, marcação por clique no mapa, geocodificação inversa e registo/desenho de parcelas com área calculada.
- **Satélite e NDVI** (`/satellite`): imagem de satélite (Esri World Imagery) com camadas NDVI oficiais NASA GIBS (MODIS 16 dias / VIIRS 8 dias), selecção de data/compósito, opacidade e legenda.
- **Scanner de campo** (`/vision`): captura por câmara/ficheiro e análise visual experimental (heurística), com resultado, confiança e limitações explícitas.

### Operações do campo (funcionais, secundárias na navegação)
- Explorações e parcelas (com geometria).
- Colheitas.
- Pós-colheita (lotes, qualidade, armazenamento).
- Stock e mercado (stock, listagens, encomendas).
- Equipa e acessos (RBAC básico).
- Conta e segurança (sessão, palavra-passe).

## Stack

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, MapLibre GL, lucide-react.
- **Backend:** Python, FastAPI, SQLAlchemy 2, Pydantic v2, Alembic, JWT (Bearer) + PBKDF2.
- **Base de dados:** PostgreSQL + PostGIS.
- **Infra local:** Docker Compose.
- **Integrações de dados (reais):** Open-Meteo (meteo/ET0), Nominatim/OpenStreetMap (geocodificação), NASA GIBS (NDVI), Esri World Imagery (base satélite).

## Estrutura do projecto

```text
TechAgro/
├── apps/web/                 # Frontend Next.js
│   └── src/
│       ├── app/              # Páginas (dashboard, intelligence, farms, satellite, vision, ...)
│       ├── components/       # UI, layout, mapa
│       ├── lib/              # API client, geo, geolocalização, cultivos, navegação
│       └── types/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/ # Endpoints versionados
│   │   ├── services/         # Inteligência agrícola, visão, etc.
│   │   ├── models/           # Modelos SQLAlchemy
│   │   └── schemas/          # Schemas Pydantic
│   ├── migrations/           # Alembic
│   └── tests/                # Pytest
├── scripts/                  # Arranque/paragem local fiável
├── docs/                     # Arquitectura, PRD, manual, log
├── infrastructure/docker/    # Init PostGIS
├── docker-compose.yml
└── .env.example
```

## Arranque rápido (Windows / PowerShell)

Pré-requisitos: Docker Desktop, Python 3.11+ (testado com 3.14), Node.js LTS.

1. Criar ambiente (primeira vez):
```powershell
Copy-Item .env.example .env
Copy-Item .env.example backend\.env

cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install --upgrade pip
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\alembic upgrade head
cd ..

cd apps\web
npm install
cd ..\..
```

2. Arrancar tudo (BD + backend + frontend):
```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-tecagro.ps1
```

3. Abrir:
- App: http://localhost:3000
- API: http://127.0.0.1:8000
- Docs API (OpenAPI): http://127.0.0.1:8000/docs
- Health: http://127.0.0.1:8000/api/v1/health

4. Parar backend/frontend (a BD Docker mantém-se):
```powershell
powershell -ExecutionPolicy Bypass -File scripts/stop-tecagro.ps1
```

> A porta da BD por omissão é `5433` (para evitar conflito com PostgreSQL local em `5432`). Ajuste `POSTGRES_PORT` / `DATABASE_URL` se necessário.

## Arranque manual (alternativa)

```powershell
docker compose up -d db

cd backend
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

```powershell
cd apps\web
npm run dev
```

## Conta de desenvolvimento

Se a base de dados local já tiver sido inicializada com os dados de desenvolvimento:
- Email: `admin@tecagro.ao`
- Palavra-passe: `Tecagro123!`

Também pode criar conta/organização pelo ecrã de registo.

## Endpoints principais (API)

- `GET /api/v1/health` - estado da API/BD
- `POST /api/v1/auth/register` | `/auth/login` | `GET /api/v1/auth/me`
- `GET/POST /api/v1/farms` | `GET/POST /api/v1/parcels` | `GET/POST/PATCH /api/v1/crop-cycles`
- `GET /api/v1/intelligence/advisory` - recomendação agronómica (meteo real + FAO-56)
- `GET /api/v1/intelligence/geocode` - pesquisa de local
- `GET /api/v1/intelligence/reverse` - geocodificação inversa
- `GET /api/v1/intelligence/satellite-layers` - camadas/datas NDVI (NASA GIBS)
- `GET/POST /api/v1/satellite-observations` | `/climate-observations`
- `POST /api/v1/vision-analyses` - análise visual experimental
- `GET/POST /api/v1/harvest-batches` | `/postharvest-lots` | `/stock-items` | `/orders`
- `GET/POST/PATCH /api/v1/users` (admin)

Documentação completa: http://127.0.0.1:8000/docs

## Testes e verificação

Backend (pytest):
```powershell
cd backend
$env:PYTHONUTF8="1"
.\.venv\Scripts\python.exe -X utf8 -m pytest -q
```

Frontend (build de produção):
```powershell
cd apps\web
npm run build
```

## Variáveis de ambiente

Ver `.env.example`. Principais:
- `DATABASE_URL` - ligação PostgreSQL/SQLAlchemy
- `POSTGRES_*` - bootstrap da BD Docker
- `CORS_ORIGINS` - origens permitidas do frontend
- `NEXT_PUBLIC_API_URL` - URL base da API para o frontend

## Limitações conhecidas (honestas)

- **Geolocalização exacta:** depende do dispositivo/browser. Requer HTTPS ou `localhost` e permissão do utilizador. Em desktop sem GPS a precisão pode ser grosseira; a UI mostra `± m`, círculo de precisão e permite corrigir por mapa/pesquisa/coordenadas.
- **NDVI:** camada visual oficial NASA GIBS (compósitos MODIS 16 dias / VIIRS 8 dias, ~250 m). Útil para tendência/vigor relativo; não é medição exacta por parcela. Nuvens e resolução limitam a interpretação.
- **Recomendações agronómicas:** estimativas de apoio à decisão (Open-Meteo + FAO-56). Não substituem observação no campo, sondas/estação local nem aconselhamento técnico.
- **Scanner de visão:** heurística experimental, não validada agronomicamente.
- **Operações legadas (colheita/pós-colheita/mercado):** fluxos base funcionais, sem lógica avançada de pagamentos/frota/certificação.
- **Segurança/produção:** falta hardening de produção (rate limiting, observabilidade, gestão de segredos, SMTP real configurado, etc.). `npm audit` pode reportar vulnerabilidades de dependências.

## Documentação

- `docs/ARCHITECTURE.md` - arquitectura
- `docs/PRD.md` - produto/requisitos
- `docs/TECAGRO_TECHNICAL_MANUAL.md` - manual técnico
- `docs/DEVELOPMENT_LOG.md` - registo de desenvolvimento e verificação
