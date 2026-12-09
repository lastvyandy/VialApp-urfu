# VialApp — Driving Test Preparation

A full-stack web application for preparing for the Chilean theoretical driving test (Classes B and C).

Developed for **IT Innovations in Business — Ural Federal University (UrFU)**. The visual identity is based on the original [VialApp frontend](https://github.com/DevAustral/VialApp_frontend).

## Features

- Illustrated question bank with 864 questions across nine categories.
- 400 pre-generated exams (200 per license), including 20 general exams and 20 per topic for each license. The first three in each group are free.
- Timed practice exams, express exams and topic-based study with answer explanations.
- Exam history with saved corrections, mistake review and progress statistics.
- In-progress answers and the exam deadline are preserved in the current browser tab.
- Spanish and English interface, with light and dark themes. Driving questions, answers and glossary definitions remain in Spanish.
- User registration, authentication, and Premium access with a development-only test checkout.
- Administration panel with user management, filters, question search and exam generation.

The application is an independent study tool. Its practice-exam scoring is not a certification or a guarantee of the official examination result. The timer and study/exam modes are intended for self-assessment, not proctored testing. Checkout is simulated in development; no real payments or card details are processed.

## Tech Stack

- **Backend:** FastAPI, Python 3.11, SQLAlchemy, SQLite (aiosqlite), Pydantic, JWT and bcrypt.
- **Frontend:** React 19, React Router, Vite, Tailwind CSS.
- **DevOps:** Docker Compose.

## Project Structure

```text
backend/
  app/                 API, models, schemas and database initialization
  data/questions.sql   Initial illustrated question catalog
  tests/               Database and exam access tests
frontend/
  public/img/          Question image assets
  src/components/      Shared UI and exam components
  src/pages/           Application pages
  src/context/         Authentication and language state
  src/services/        HTTP services
  tests/               Image indexing and catalog tests
docker-compose.yml
```

The SQLite database (`backend/vialapp.db`) is created on first startup. Questions are loaded from the SQL catalog, and all runtime queries use SQLite. Missing catalog exams are generated automatically on startup without replacing existing exams or results. Users, exam results and generated exams are stored in the same database. Local database files are not committed to Git.

## Quick Start

```bash
git clone https://github.com/lastvyandy/VialApp-urfu.git
cd VialApp-urfu
docker compose up -d
```

- Frontend: http://localhost:5173
- API documentation: http://localhost:8000/docs

All 821 optimized WebP question images are included in `frontend/public/img/`. The image index supports shared images and multiple images per question. The administration panel displays consecutive catalog numbers while retaining original source references internally for image matching. Search by catalog number or question text; use `ref:1392` to look up an original source reference.

The backend generates a private session key in `backend/.session-key` on first startup, so login sessions survive restarts. A private `SECRET_KEY` in `.env` overrides this key. Never commit either file.

### Local administrator

Docker Compose initializes the question bank, exam catalog and a local administrator automatically.

- Username: `admin`
- Password: `123456`

The default credentials are for local coursework only. Both ports are bound to loopback. To choose a different initial password, set `LOCAL_ADMIN_PASSWORD` in a local `.env` before first startup. The initializer never overwrites an existing account or password. Automatic administrator creation is disabled outside development; do not reuse the coursework database in production. Regular student accounts can be registered through the application.

## Checks

For frontend dependency updates, regenerate the lockfile with `npm install --package-lock-only` in `frontend/` and commit it. The Dockerfile uses `npm ci` whenever a lockfile is present.

```bash
docker compose exec backend python -m unittest discover -s tests
docker compose exec frontend node --test tests/questionImages.test.js tests/catalogImages.test.js tests/examSession.test.js
docker compose exec frontend npm run build
```

The React frontend uses reusable components, shared hooks, state-derived filters, nested routes and asynchronous HTTP services.

## Author

- **Jorge Manríquez** — Ural Federal University, 2026.
