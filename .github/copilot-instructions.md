# Copilot / AI Agent Instructions for Personal Finance Tracker

Short, actionable guidance to help AI coding agents be productive in this repo.

1. Project snapshot
   - Full-stack Node/Express backend (folder: `backend/`) and a static frontend (folder: `frontend/`).
   - Database: MySQL (SQL scripts in `sql/create_tables.sql` and `sql/seed_data.sql`). The project depends on `mysql2` (see `package.json`).

2. Entry points & run commands
   - Check `package.json` in repo root for scripts. Common dev commands:
     - Install: `npm install`
     - Dev (nodemon): `npm run dev` (runs `index.js` by default per `package.json`).
   - NOTE: `package.json` references `index.js` as the main script; the backend code is under `backend/`. Verify the actual server entry (e.g., `backend/server.js`) before running; if `index.js` is missing, run `node backend/server.js` or update `package.json`.

3. Architecture & data flow (what to look for)
   - Routes: `backend/routes/*.js` — these map HTTP paths to controller functions. Example pattern: `routes/authRoutes.js` → `controllers/authController.js`.
   - Controllers: `backend/controllers/*Controller.js` — implement request handling, call models and helpers, and `next(err)` to forward errors to middleware.
   - Models: `backend/models/*.js` — represent DB interactions (queries using `mysql2`). Keep SQL/DB logic centralized here.
   - Middleware: `backend/middleware/*` — `authMiddleware.js` handles JWT auth checks; `errorHandler.js` centralizes error responses.
   - Utils: `backend/utils/*` — `token.js` creates/parses JWTs, `validator.js` handles input validation, `helpers.js` contains small reusable helpers.
   - Frontend: `frontend/js/*.js` include page-specific logic. `frontend/js/api.js` is the likely place for fetch wrappers calling backend endpoints; `frontend/*.html` pages map to JS files (e.g., `transactions.html` ↔ `js/transactions.js`).

4. Auth & security patterns
   - JWT-based auth is used (`jsonwebtoken` in `package.json`). Tokens are created/verified via `backend/utils/token.js` and enforced by `backend/middleware/authMiddleware.js` on protected routes.
   - Passwords: `bcrypt` dependency indicates passwords are hashed in `User` model or `authController`.

5. Database & migration notes
   - Schema and seed data live under `sql/`. Prefer running `mysql` client with `create_tables.sql` then `seed_data.sql` to set up local DB.
   - Connection details are expected in `backend/config/db.js` (looks for host, user, password, database). Check `.env` usage and `dotenv` in code.

6. Project-specific conventions
   - File mapping convention: `routes/XRoutes.js` → `controllers/XController.js` → `models/X.js`.
   - Controllers should be async functions that forward errors via `next(err)` so `middleware/errorHandler.js` can format responses.
   - Frontend JS files are page-scoped (one file per html page) and call a centralized `api.js` helper for HTTP requests.

7. Integration points & dependencies to verify
   - `mysql2`, `express`, `jsonwebtoken`, `bcrypt`, `cors`, `dotenv` are core. Confirm version compatibilities in `package.json` before upgrades.
   - Confirm that `backend/config/db.js` is used by `models/*.js` for DB pool/connection.

8. Debugging & local dev tips
   - If `npm run dev` fails due to missing `index.js`, start server with `node backend/server.js` or create a top-level `index.js` that requires `backend/server.js`.
   - Use `nodemon` for fast iteration: `npm run dev`.
   - To debug Node with inspector: `node --inspect-brk backend/server.js`.

9. What NOT to change without confirmation
   - DB schema in `sql/` — changing it will affect seeded data and tests (if added).
   - Auth token format and secret usage — changing signing logic needs client updates.

10. Quick examples to follow (patterns discovered)
   - Route -> Controller skeleton:
     - `backend/routes/transactionRoutes.js` imports `transactionController` and wires `router.post('/', transactionController.createTransaction)`.
   - Controller error forwarding:
     - `async function create(req, res, next) { try { /*...*/ } catch (err) { next(err); } }`

If anything above is unclear or you want me to generate a starter `index.js`/server bootstrap or update `package.json` to point to the correct entry, tell me and I will implement it. What should I improve or add to this file?
