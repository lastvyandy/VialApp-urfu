# VialApp — Driving Test Preparation

A full-stack web application for preparing for the Chilean theoretical driving test (Classes B and C).

Developed for **IT Innovations in Business — Ural Federal University (UrFU)**. The visual identity is based on the original [VialApp frontend](https://github.com/DevAustral/VialApp_frontend).

## Features

- Illustrated question bank with 1,295 active questions across nine categories.
- 400 pre-generated exams (200 per license), including 20 general exams and 20 per topic for each license. The first three in each group are free.
- Timed practice exams, express exams and topic-based study with answer explanations.
- Exam history with saved corrections and a personal progress dashboard, including category accuracy, score trends, activity and personalized mistake practice.
- In-progress answers and the exam deadline are preserved in the current browser tab. If a question has changed, a new attempt is required instead of grading stale answers.
- Spanish and English interface and question catalog, with light and dark themes. Glossary definitions and text embedded in original illustrations remain in Spanish.
- User registration, authentication, and Premium access with an optional simulated checkout.
- Administration panel with user management, question creation and editing, required illustrations, filters and exam generation.

The application is an independent study tool. Its practice-exam scoring is not a certification or a guarantee of the official examination result. The timer and study/exam modes are intended for self-assessment, not proctored testing. Checkout is simulated in development or explicitly enabled for an academic demo; no real payments or card details are processed.

## Tech Stack

- **Backend:** FastAPI, Python 3.11, SQLAlchemy, SQLite (aiosqlite), Pydantic, JWT and bcrypt.
- **Frontend:** React 19, React Router, Vite, Tailwind CSS.
- **DevOps:** Docker Compose.

## Project Structure

```text
backend/
  app/                 API, models, schemas and database initialization
  data/questions*.sql  Original and expanded illustrated question catalog
  data/translations/   English question catalog (offline)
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

All 1,232 optimized WebP question images are included in `frontend/public/img/`. The image index supports shared images and multiple images per question (1,299 source references, 1,315 associations). Four references (872, 1022, 1024, 1031) are withheld because their illustrations do not match the question. Other associations are checked by filename, not individually certified. The administration panel displays consecutive catalog numbers while retaining original source references internally for image matching. Search by catalog number or question text; use `ref:1392` to look up an original source reference.

The backend generates a private session key in `backend/.session-key` on first startup, so login sessions survive restarts. A private `SECRET_KEY` in `.env` overrides this key. Never commit either file.

### Local administrator

Docker Compose initializes the question bank, exam catalog and a local administrator automatically.

- Username: `admin`
- Password: `123456`

The default credentials are for local coursework only. Both ports are bound to loopback. To choose a different initial password, set `LOCAL_ADMIN_PASSWORD` in a local `.env` before first startup. The initializer never overwrites an existing account or password. Automatic administrator creation is disabled outside development; do not reuse the coursework database in production. Regular student accounts can be registered through the application.

### Manage questions and track progress

- In **Admin → Question Bank**, use **Add question** or **Edit question**. Enter the question and answer alternatives in Spanish and English, select the license classes, category and shared correct answers. Explanations are optional, but must be entered in both languages when provided. Upload one PNG, JPEG or WebP illustration (up to 2 MB) when creating a question, or keep/replace the existing illustration when editing. New uploads are stored in SQLite. Existing exam assignments are protected: changes that would make a question incompatible with an existing exam are rejected.
- New questions are available in new express exams, topic practices and admin-generated exams. Valid existing exam question sets are retained. Exams containing archived questions are unavailable for new attempts; missing standard catalog slots are generated again without deleting old results.
- In **Progress**, students can filter their saved exam and practice results by license and time period; view strengths, weak areas, pass rate, accuracy, score history, activity and frequently missed questions; and start a practice session based on their latest incorrect answers. Questions left unanswered count as incorrect. Previous periods are compared only when both have data.

Existing SQLite databases are upgraded on startup without deleting results or replacing the original question bank. English translations cover all 1,735 questions in the original bank, including the 1,295 illustrated questions used for fresh installations. Older installations retain historical records; startup adds missing illustrated questions, archives questions without a supported image (unless an uploaded image exists), and fills missing or partially populated English fields. Archived records are excluded from the active administration and exam catalogs, but saved results remain accessible. English fields are filled only when the original Spanish text matches, and existing admin translations are not overwritten on restart. Saved results retain the wording, answers, correction and image reference from the original submission in both languages; older results use a translation only when their original wording matches. A custom legacy question without a matching translation is explicitly shown in Spanish until an admin completes its English version.

Translations were generated offline using the CC BY 4.0 [OPUS-MT Spanish/Catalan/Occitan to English model](https://huggingface.co/Helsinki-NLP/opus-mt-tc-big-cat_oci_spa-en) ([CTranslate2 conversion](https://huggingface.co/CristianRojaas/opus-mt-tc-big-es-en-ct2-int8)) and checked for catalog coverage, answer-letter consistency and selected driving terminology. No translation service is required at runtime. Spanish is the reference version; English is a machine-assisted translation for academic review, not a certified translation. Original image labels and glossary definitions have not been translated.

## Production deployment

Use the separate production Compose file on a single Docker host. It compiles React,
serves the application through Nginx (including direct links to React routes), proxies
the API under the same origin, and stores SQLite in a persistent named volume. The
backend is not published directly. The local coursework Compose file remains unchanged.
Production builds recompress large WebP files only when they save at least 15%,
without resizing or changing their names. Source images stay untouched, and Nginx
caches the served question images for seven days.

1. Generate a private secret (e.g. `python -c "import secrets; print(secrets.token_urlsafe(48))"`).
   Put the value after `SECRET_KEY=` in the root `.env` file. Do not reuse the development
   database or default administrator credentials.
2. Build and start the production services:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.prod.yml ps
   ```

   The application listens on `http://127.0.0.1:8080` by default; `/health` checks the API.
   For public access, configure an HTTPS reverse proxy on the host pointing to this address.
   Set `APP_PORT` if the port is already taken. Any different hosting platform needs its own
   configuration; do not expose the development service to the Internet.
3. Register an account through the application, then grant the administrator role on the host:

   ```bash
   docker compose -f docker-compose.prod.yml exec backend python -m app.grant_admin your-email@example.com
   ```

   Sign out and back in. The production installation never creates the default local administrator.
4. Payments are disabled by default. For an academic demonstration only, set
   `DEMO_CHECKOUT_ENABLED=true` in `.env` and recreate the backend service.
   This enables simulated Premium activation for all registered users; no real money is handled.
   Otherwise, grant Premium through the admin panel.
5. Back up the database before updates. Stop writes by stopping the backend first:

   ```bash
   docker compose -f docker-compose.prod.yml stop backend
   docker compose -f docker-compose.prod.yml cp backend:/data/vialapp.db ./vialapp-backup.db
   docker compose -f docker-compose.prod.yml up -d
   ```

   Keep the secret and backup private. Never use `down -v` unless you intend to delete
   production data. This SQLite deployment is designed for a single application instance,
   not multiple replicas.

## Checks

For frontend dependency updates, regenerate the lockfile with `npm install --package-lock-only` in `frontend/` and commit it. The Dockerfile uses `npm ci` with the committed lockfile.

```bash
docker compose exec backend python -m unittest discover -s tests
docker compose exec frontend node --test tests/questionImages.test.js tests/catalogImages.test.js tests/examSession.test.js tests/questionLanguage.test.js
docker compose exec frontend npm run build
```

The React frontend uses reusable components, shared hooks, state-derived filters, nested routes and asynchronous HTTP services.

## Author

- **Jorge Manríquez** — Ural Federal University, 2026.
