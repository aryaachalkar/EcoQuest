# 🌿 EcoQuest — India's Gamified Eco-Learning Platform

> **Frigga Cloud Labs — MERN Stack Internship Technical Assessment**  
> **Video Pitch:** [Watch Demo Video](https://docs.google.com/videos/d/1-IZxaGxpePJSpsio2SNv_DQ8mmWdoxpfYVnujYPjJa8/edit?usp=sharing)  
> **Live Deployment (legacy static site):** [eco-quest-gold.vercel.app](https://eco-quest-gold.vercel.app)  
> **GitHub Repository:** [github.com/aryaachalkar/EcoQuest](https://github.com/aryaachalkar/EcoQuest)  
> **Code0 Report & Evidence:** [Code0_Internship_Report.pdf](EcoQuest_Code0_Internship_Submission/Code0_Internship_Report.pdf) · [Evidence Folders](EcoQuest_Code0_Internship_Submission/)

---

## 🌍 Problem Statement

Environmental education in many Indian schools remains largely theoretical, with limited connection between classroom topics and real-world sustainability action. EcoQuest bridges that gap for students in Classes 1–10 (originally targeting Classes 6–10) by pairing curriculum lessons and backend-graded quizzes with real-world eco-tasks reviewed by teachers and NGO partners.

---

## 🚦 Current Implementation Status

EcoQuest has completed its core MERN migration (`client/` + `backend/`) while preserving the original static HTML/CSS/JS site in `frontend/` as a fallback:

| Area | Status | Details |
| --- | --- | --- |
| **Express + MongoDB API (`backend/`)** | Implemented & unit-tested | 27 REST endpoints across health, auth, users, lessons, quizzes (including teacher/NGO CRUD), and tasks; 6 Mongoose models; idempotent seeder; JWT (HS256) auth, role guards, rate limiting, security headers, and upload validation. |
| **React + Vite Auth & Shell (`client/`)** | Implemented & unit-tested | `/login` (`AuthPage`), session hydration, JWT expiry handling, centralized API client, `ProtectedRoute`, `AppLayout`, `Sidebar`, and `Topbar`. |
| **React Learning & Action Pages (`client/`)** | Implemented & unit-tested | `/dashboard`, `/lessons`, `/lessons/:id` (`DOMPurify`-sanitized), `/quizzes`, `/quizzes/:lessonId`, `/tasks`, `/tasks/upload`, `/tasks/:taskId/upload`, `/leaderboard`, `/reviews` (teacher/NGO only), and `/profile`. |
| **Legacy Static Frontend (`frontend/`)** | Preserved | Original static HTML/CSS/JS pages remain in `frontend/` and are served by Express only when `client/dist/` does not exist. |
| **Production Hardening Batch 1** | Uncommitted on `fix/ecoquest-production-hardening-1` | Adds `client/vercel.json`, `NotFoundPage`, `trust proxy` support, DB readiness check on `/api/health`, startup env validation (`validateEnv.js`), and `pointsPerQuestion` `409` lock on attempted quizzes. |

> **Verification Note:** On the current working branch (`fix/ecoquest-production-hardening-1`), automated unit tests pass for `backend/` (**57/57**, 19 suites) and `client/` (**43/43**, 7 test files), and `client/` builds cleanly (`npm run build`, `301 ms`). Live MongoDB Atlas integration testing and end-to-end authenticated production browser verification were **not** executed in this documentation review.

---

## 🏗️ System Architecture

```mermaid
graph TB
    subgraph Client["React + Vite Frontend (client/)"]
        AUTHUI["AuthPage (/login)"]
        SHELL["AppLayout + ProtectedRoute"]
        LEARN["Dashboard · Lessons · LessonDetail<br/>Quizzes · QuizTake · Profile"]
        ACT["Tasks · UploadProof · Leaderboard<br/>ReviewQueue (teacher/ngo)"]
        API["Fetch API Client (client/src/api/)"]
        CTX["AuthContext (session & JWT handling)"]
    end

    subgraph Legacy["Legacy Static Frontend (frontend/)"]
        HTML["Static HTML/CSS/JS pages<br/>(fallback when client/dist is absent)"]
    end

    subgraph Backend["Express REST API (backend/)"]
        SEC["Security Headers, CORS & Auth Rate Limiter"]
        MW["JWT Auth (HS256), Validation & Multer Upload"]
        ROUTES["Routes: /api/health, /api/auth, /api/users,<br/>/api/lessons, /api/quizzes, /api/tasks"]
        CTRL["Controllers & Utils<br/>(transactions, safe file cleanup)"]
        UPLOADS["Static Proof Files (/uploads)"]
    end

    subgraph DB["MongoDB (Mongoose ODM)"]
        M1["User"]
        M2["Lesson"]
        M3["Quiz"]
        M4["QuizAttempt"]
        M5["Task"]
        M6["TaskSubmission"]
    end

    AUTHUI --> CTX --> API
    SHELL --> LEARN & ACT
    API -->|"Vite proxy in dev (:5173 → :5000)<br/>or VITE_API_URL in prod"| SEC
    HTML -.->|"Fallback static serve"| SEC
    SEC --> MW --> ROUTES --> CTRL
    CTRL --> M1 & M2 & M3 & M4 & M5 & M6
    CTRL --> UPLOADS
```

- **Development mode:** Vite runs on `http://localhost:5173` and proxies `/api` and `/uploads` requests to `http://localhost:5000` (configured in `client/vite.config.js`).
- **Production serve behavior (`backend/server.js`):** Express serves `client/dist/` (with SPA fallback to `index.html`) when it exists; otherwise it falls back to serving `frontend/`. Unknown `/api/*` routes always return JSON `404`.
- **Security middleware:** `x-powered-by` is disabled, custom security headers are applied, CORS is controlled via `CORS_ORIGIN`, `/api/auth` is rate-limited (`30` requests per `15` minutes), and `JWT_SECRET` is used with HS256 pinning.

---

## 🛠️ Tech Stack & Dependencies

### React Frontend (`client/package.json`)
| Package | Range | Purpose |
| --- | --- | --- |
| `react` / `react-dom` | `^18.3.1` | UI rendering |
| `react-router-dom` | `^6.28.0` | Client-side routing & protected routes |
| `dompurify` | `^3.1.7` | HTML sanitization |
| `vite` *(dev)* | `^5.4.11` | Dev server, API proxy & production bundler |
| `@vitejs/plugin-react` *(dev)* | `^4.3.4` | React integration for Vite |
| `vitest` *(dev)* | `^2.1.9` | Frontend unit/component test runner |
| `jsdom` *(dev)* | `^25.0.1` | DOM environment for Vitest |

### Express Backend (`backend/package.json`)
| Package | Range | Purpose |
| --- | --- | --- |
| `express` | `^4.21.0` | HTTP server & REST API routing |
| `mongoose` | `^8.7.0` | MongoDB ODM, schemas, validation & indexes |
| `jsonwebtoken` | `^9.0.2` | JWT creation & HS256 verification |
| `bcryptjs` | `^2.4.3` | Password hashing |
| `express-validator` | `^7.2.0` | Request validation & sanitization |
| `multer` | `^1.4.5-lts.1` | Proof image uploads (JPEG/PNG/GIF/WebP, max 5 MB) |
| `cors` | `^2.8.5` | Cross-Origin Resource Sharing |
| `dotenv` | `^16.4.5` | Environment variable loading |
| `nodemon` *(dev)* | `^3.1.7` | Dev auto-restart |

*(Exact resolved versions are pinned in `backend/package-lock.json` and `client/package-lock.json`. Node's built-in `node --test` runner is used for backend tests.)*

---

## 🗄️ Database Models (MongoDB / Mongoose)

All six models use `timestamps: true`. For complete field rules, validation constraints, indexes, and migration notes, see [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md).

| Model | Collection | File | Key Purpose & Indexes |
| --- | --- | --- | --- |
| `User` | `users` | `backend/models/User.js` | Student, teacher, and NGO accounts (`role`: `student`, `teacher`, `ngo`), bcrypt password (`select: false`), `totalPoints`. Unique indexes on `email` and `rollNumber`; leaderboard index `{ role: 1, totalPoints: -1, createdAt: 1 }`. |
| `Lesson` | `lessons` | `backend/models/Lesson.js` | Curriculum lessons for `classStandard` `1`–`10` with HTML/rich text `content` and `icon`. Index `{ classStandard: 1, title: 1 }`. |
| `Quiz` | `quizzes` | `backend/models/Quiz.js` | Quizzes linked to `Lesson` (`lessonId`), `pointsPerQuestion` (`1`–`100`), and questions whose `correctAnswer` must match an entry in `options`. Index `{ lessonId: 1 }`. |
| `QuizAttempt` | `quizattempts` | `backend/models/QuizAttempt.js` | Records one graded attempt per student per quiz (`score`, `totalQuestions`, `correctAnswers`, `pointsEarned`). Unique index `{ userId: 1, quizId: 1 }`; history index `{ userId: 1, createdAt: -1 }`. |
| `Task` | `tasks` | `backend/models/Task.js` | Real-world eco-tasks with `pointsReward` (`1`–`1000`), `difficulty` (`easy`, `medium`, `hard`), and `icon`. Index `{ difficulty: 1, createdAt: -1 }`. |
| `TaskSubmission` | `tasksubmissions` | `backend/models/TaskSubmission.js` | Photo proof submissions (`proofImageUrl`, optional `studentNote`, `status`: `pending`/`approved`/`rejected`, `reviewerNote`, `submittedAt`). Indexes `{ status: 1, submittedAt: -1 }`, `{ userId: 1, submittedAt: -1 }`, and `{ userId: 1, taskId: 1, status: 1 }`. |

---

## 📁 Project Structure

```text
EcoQuest/
├── backend/                     # Node.js + Express + MongoDB REST API
│   ├── config/
│   │   └── db.js                # MongoDB connection & graceful disconnect
│   ├── controllers/             # Business logic per resource
│   │   ├── authController.js
│   │   ├── lessonController.js
│   │   ├── quizController.js
│   │   ├── taskController.js
│   │   └── userController.js
│   ├── middleware/              # Cross-cutting Express middleware
│   │   ├── auth.js              # JWT protect (HS256) & role authorize()
│   │   ├── errorHandler.js      # JSON 404 & centralized error handler
│   │   ├── security.js          # Security headers & rate limiter
│   │   ├── upload.js            # Multer image upload config (5 MB max)
│   │   └── validate.js          # express-validator & ObjectId checks
│   ├── models/                  # Mongoose schemas (6 collections)
│   │   ├── Lesson.js
│   │   ├── Quiz.js
│   │   ├── QuizAttempt.js
│   │   ├── Task.js
│   │   ├── TaskSubmission.js
│   │   └── User.js
│   ├── routes/                  # Express routers mounted under /api/*
│   │   ├── auth.js
│   │   ├── lessons.js
│   │   ├── quizzes.js
│   │   ├── tasks.js
│   │   └── users.js
│   ├── tests/                   # Backend unit tests (node --test)
│   │   ├── auth.test.js
│   │   ├── models.test.js
│   │   ├── quizzes.test.js
│   │   ├── robustness.test.js
│   │   └── users.test.js
│   ├── uploads/                 # Runtime proof uploads (.gitkeep tracked)
│   ├── utils/                   # Shared backend helpers
│   │   ├── ApiError.js
│   │   ├── asyncHandler.js
│   │   ├── fileUtils.js
│   │   └── transaction.js
│   ├── .env.example             # Environment variable template
│   ├── package.json
│   ├── package-lock.json
│   ├── seed.js                  # Idempotent development seed script
│   └── server.js                # Express app factory & server entrypoint
│
├── client/                      # React 18 + Vite frontend
│   ├── src/
│   │   ├── api/                 # API client & resource helpers + tests
│   │   ├── components/          # Shared UI components & AppLayout
│   │   ├── context/             # AuthContext + tests
│   │   ├── pages/               # Auth, Dashboard, Lessons, Quizzes, Tasks, UploadProof, Leaderboard, Reviews, Profile + tests
│   │   ├── styles/              # CSS tokens, global, layout, component, page & auth styles
│   │   ├── utils/               # Formatting utilities + tests
│   │   ├── App.jsx              # Route definitions
│   │   └── main.jsx             # React entry point
│   ├── .env.example             # Frontend env template
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js           # Dev server (:5173) & /api, /uploads proxy
│   └── vitest.config.js         # Vitest configuration
│
├── EcoQuest_Code0_Internship_Submission/  # Organized Code0 screenshots & 14-page PDF report
│   ├── Activity_1/ .. Activity_5/
│   └── Code0_Internship_Report.pdf
│
├── docs/                        # Project documentation
│   ├── CODE0_DEVELOPMENT_LOG.md
│   └── DATABASE_SCHEMA.md
│
├── frontend/                    # Legacy static HTML/CSS/JS site (fallback)
├── scripts/                     # Legacy utility/build scripts
├── .gitignore
└── README.md
```

---

## 🌐 API Endpoints

All routes are mounted in `backend/server.js`. Protected endpoints require `Authorization: Bearer <token>`.

### Health
| Method | Endpoint | Auth / Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ success, status, message, timestamp }`. |

### Authentication (`/api/auth` — rate-limited: 30 req / 15 min)
| Method | Endpoint | Auth / Role | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Always creates a `student` account (`firstName`, `lastName`, `schoolName`, `classStandard` 1–10, `email`, `rollNumber`, `password` min 8 chars). |
| `POST` | `/api/auth/login` | Public | Authenticates using `identifier` (email or roll number), `password`, and optional `role` (`student`, `teacher`, `ngo`). |

### Users & Leaderboard (`/api/users`)
| Method | Endpoint | Auth / Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/users/me` | Authenticated | Returns current user profile and stats. |
| `PUT` | `/api/users/me` | Authenticated | Updates optional `firstName`, `lastName`, `schoolName`, `classStandard` (1–10). |
| `GET` | `/api/users/leaderboard` | Public | Supports optional `?classStandard=1..10` filter. |

### Lessons (`/api/lessons`)
| Method | Endpoint | Auth / Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/lessons` | Public | Supports optional `?classStandard=1..10` filter. |
| `GET` | `/api/lessons/:id` | Public | Returns a single lesson (validates MongoDB ObjectId). |
| `POST` | `/api/lessons` | `teacher`, `ngo` | Creates a lesson (`title`, `description`, `content`, `classStandard` 1–10, optional `icon`). |
| `PUT` | `/api/lessons/:id` | `teacher`, `ngo` | Updates an existing lesson. |
| `DELETE` | `/api/lessons/:id` | `teacher`, `ngo` | Deletes a lesson (returns `409` if linked quizzes have existing attempts). |

### Quizzes (`/api/quizzes`)
| Method | Endpoint | Auth / Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/quizzes/my-attempts` | Authenticated | Returns the signed-in user's quiz attempt history. |
| `GET` | `/api/quizzes/manage/:lessonId` | `teacher`, `ngo` | Returns full quiz including `correctAnswer` for editing. |
| `GET` | `/api/quizzes/:lessonId` | Public | Returns the student quiz (strips `correctAnswer`, validates ObjectId). |
| `POST` | `/api/quizzes/submit` | Authenticated | Submits `quizId` and `answers` (`[{ questionId, selectedAnswer }]`) for backend grading. |
| `POST` | `/api/quizzes` | `teacher`, `ngo` | Creates a quiz linked to a lesson (`409` if duplicate quiz exists for that lesson). |
| `PUT` | `/api/quizzes/:id` | `teacher`, `ngo` | Updates a quiz (`409` if replacing questions on an attempted quiz). |
| `DELETE` | `/api/quizzes/:id` | `teacher`, `ngo` | Deletes a quiz (`409` if student attempts already exist). |

### Tasks & Proof Submissions (`/api/tasks`)
| Method | Endpoint | Auth / Role | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/tasks` | Public | Supports optional `?difficulty=easy\|medium\|hard`. |
| `GET` | `/api/tasks/my-submissions` | Authenticated | Returns the signed-in user's task submissions. |
| `GET` | `/api/tasks/pending-reviews` | `teacher`, `ngo` | Lists submissions; optional `?status=pending\|approved\|rejected`. |
| `POST` | `/api/tasks/upload-proof` | Authenticated | Uploads proof via `multipart/form-data` using field `proofImage` (`JPEG`, `PNG`, `GIF`, or `WebP`, max `5 MB`). |
| `PUT` | `/api/tasks/review/:submissionId` | `teacher`, `ngo` | Approves or rejects a submission (`status`: `approved` or `rejected`, optional `reviewerNote` max 500 chars). |
| `GET` | `/api/tasks/:id` | Public | Returns a single task (validates MongoDB ObjectId). |
| `POST` | `/api/tasks` | `teacher`, `ngo` | Creates a task (`title`, `description`, `pointsReward` 1–1000, optional `difficulty`, `icon`). |
| `PUT` | `/api/tasks/:id` | `teacher`, `ngo` | Updates an existing task. |
| `DELETE` | `/api/tasks/:id` | `teacher`, `ngo` | Deletes a task (returns `409` if pending or approved submissions exist). |

Uploaded proof files are served from `/uploads` without directory listing.

---

## ⚙️ Environment Setup

Copy the provided example templates and fill in local values. **Never commit real `.env` files or secrets.**

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```bash
cp backend/.env.example backend/.env
```

Variables defined in `backend/.env.example`:
- `PORT` — HTTP server port (default placeholder: `5000`)
- `NODE_ENV` — Runtime mode (e.g., `development`)
- `MONGO_URI` — MongoDB connection string (local MongoDB or MongoDB Atlas)
- `JWT_SECRET` — Long random string used for HS256 JWT signing
- `JWT_EXPIRES_IN` — Token lifetime (default placeholder: `7d`)
- `CORS_ORIGIN` — Comma-separated list of allowed frontend origins

### Client (`client/.env`, optional)
If you need to override the API base URL, copy `client/.env.example` to `client/.env`:
```bash
cp client/.env.example client/.env
```

Variable defined in `client/.env.example`:
- `VITE_API_URL` — Base URL of the Express API without trailing slash (default placeholder: `http://localhost:5000/api`)

> **Repository Hygiene Note:** `backend/.env` and `backend/node_modules/` are ignored by `.gitignore` and are no longer tracked on the current branch HEAD. However, `backend/.env` was committed in an earlier Git revision (`dd65046`), so any credentials from that historical commit should be treated as exposed and rotated.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (recent LTS recommended) and npm
- MongoDB Atlas cluster or local MongoDB instance

### 1. Clone the Repository
```bash
git clone https://github.com/aryaachalkar/EcoQuest.git
cd EcoQuest
```

### 2. Install & Run the Backend
```bash
cd backend
npm install
# Configure backend/.env from backend/.env.example first
npm run seed      # Optional: idempotent seed (preserves existing records)
npm run dev       # Development with nodemon (http://localhost:5000)
# or:
npm start         # Production start (http://localhost:5000)
```

> **Production Seed Guard:** `npm run seed` refuses to run when `NODE_ENV=production` unless `ALLOW_PROD_SEED=true` is explicitly set.

### 3. Install & Run the React Client
In a separate terminal:
```bash
cd client
npm install
npm run dev       # Vite dev server (http://localhost:5173, proxies /api & /uploads)
```

### 4. Production Build (Served by Express)
```bash
cd client
npm run build     # Outputs static assets to client/dist/
npm run preview   # Optional: preview built client locally
```

When `client/dist/` exists, starting `backend` (`npm start`) serves the built React app alongside `/api/*`. If `client/dist/` is removed, Express falls back to serving `frontend/`.

---

## 🚢 Deployment Configuration & Known Limitations

### Deployment Targets
- **Frontend (Vercel):** Set Root Directory to `client`, Build Command to `npm run build`, Output Directory to `dist`, and `VITE_API_URL` to your deployed backend `/api` URL (no trailing slash). Note: SPA fallback routing (`client/vercel.json`) and `NotFoundPage` are prepared in the uncommitted `fix/ecoquest-production-hardening-1` batch.
- **Backend (Render):** Set Root Directory to `backend`, Start Command to `npm start`, and configure `NODE_ENV=production`, `MONGO_URI` (MongoDB Atlas), `JWT_SECRET` (strong random secret), `JWT_EXPIRES_IN`, and `CORS_ORIGIN` (exact Vercel frontend origin).
- **Database (MongoDB Atlas):** Use a rotated database user password and restrict network access appropriately.

### Known Limitations
- **Ephemeral file uploads on Render:** Proof images currently write to local disk (`backend/uploads/`), which resets on restarts/redeployments. Cloud object storage (Cloudinary / Cloudflare R2 / S3) is recommended for durable production storage.
- **Legacy static content not in MongoDB:** Embedded YouTube video nodes and winding journey maps from the legacy `frontend/` pages are not represented in the MongoDB `Lesson` model; `LessonDetailPage` renders sanitized HTML lesson content from MongoDB.
- **Deferred major dependency upgrades:** `mongodb@6.20.0` (via `mongoose@8.x`), `react-router-dom@6.x`, and dev-only `vite@5.x`/`vitest@2.x` advisories require tested major-version upgrades.
- **Pagination & ranking tie rules:** Review/attempt/submission history lists are currently unpaginated, and leaderboard ties use sequential row numbers while `/api/users/me` uses shared tied ranks.
- **Pending Code0 review plans (Activities 3–5):** The three analysis and planning review activities are **completed**, while their specific proposed Code0 plans (`c5288dc9`, `01ee1688`, `e82d45e5`) remained awaiting human approval and are **not** claimed as implemented code changes.

---

## 🧪 Tests & Verification Commands

Run these from the repository root:

```bash
# Backend unit tests (Node built-in test runner)
cd backend && npm test

# Client unit/component tests (Vitest + jsdom)
cd client && npm test

# Client production build (Vite)
cd client && npm run build
```

Latest verified local results (`fix/ecoquest-production-hardening-1`):
- Backend unit tests: **57/57 passed** (19 suites, 0 failed)
- Client unit/component tests: **43/43 passed** (7 test files, 0 failed)
- Client production build: **Passed** (`vite build`, `301 ms`, outputs `client/dist/`)

---

## 🔑 Seeded Demo Accounts (`backend/seed.js`)

Running `npm run seed` creates 7 development users (5 students, 1 teacher, 1 NGO), 5 lessons, 3 quizzes, and 8 tasks without deleting existing records. Login accepts either email or roll number via `identifier`. Change passwords outside local development.

| Role | Name | Email | Roll Number | Password | Initial Points |
| --- | --- | --- | --- | --- | ---: |
| Student | Aarav Sharma | `aarav@school.edu` | `ROLL2025001` | `password123` | 320 |
| Student | Priya Patel | `priya@school.edu` | `ROLL2025002` | `password123` | 450 |
| Student | Rohan Gupta | `rohan@school.edu` | `ROLL2025003` | `password123` | 280 |
| Student | Ananya Singh | `ananya@school.edu` | `ROLL2025004` | `password123` | 510 |
| Student | Vikram Desai | `vikram@school.edu` | `ROLL2025005` | `password123` | 390 |
| Teacher | Mrs. Sunita Verma | `sunita.teacher@school.edu` | `TEACH001` | `teacher123` | 0 |
| NGO | Pune Rivers Trust | `ngo.partner@ecoquest.org` | `NGO001` | `ngopartner123` | 0 |

---

# AI Development Experience — Code0

As part of the internship technical assessment, **all five** structured engineering activities using the **Code0 (CodeZero) VS Code extension** were completed alongside independent code review and terminal verification. Note the distinction between **completing a review/planning activity** and **implementing its proposed plan**: Activity 1 was implemented and verified, Activity 2 was a completed read-only review, and Activities 3–5 were completed analysis and planning reviews whose proposed plans remained awaiting approval (not implemented as code changes).

Original evidence screenshots are preserved in `activity/`, organized copies are packaged in `EcoQuest_Code0_Internship_Submission/Activity_1..5/`, and the full illustrated report is available at `EcoQuest_Code0_Internship_Submission/Code0_Internship_Report.pdf`.

### Summary of Code0 Activities

| # | Activity Title | Completion Status | Key Files / Area | Independent Terminal Evidence |
| --- | --- | --- | --- | --- |
| 1 | **Authentication and API Resilience** | **COMPLETED — IMPLEMENTED AND VERIFIED** | `client/src/api/client.js`, `client/src/context/AuthContext.jsx`, `client/vitest.config.js`, `client.test.js`, `AuthContext.test.jsx` | `npm --prefix client test` → **2 test files passed, 9/9 tests passed** (`385 ms`) |
| 2 | **Backend API Development and Debugging** | **COMPLETED — READ-ONLY REVIEW** | `lessons.js`, `tasks.js`, `taskController.js`, `quizController.js`, `userController.js` | `cd backend && npm test` (passing auth & model suites visible; summary line scrolled out of frame) |
| 3 | **React Component Development and Integration** | **COMPLETED — CODE0 ANALYSIS AND PLANNING REVIEW** *(plan `c5288dc9` awaiting approval)* | `client/src/pages/QuizTakePage.jsx`, `client/src/components/Modal.jsx`, `AuthContext.jsx` | `client`: `npm test` → **7 files, 43/43 tests passed** (`752 ms`); `npm run build` → **built in `292 ms`** |
| 4 | **Database Integration and Data Validation** | **COMPLETED — CODE0 ANALYSIS AND PLANNING REVIEW** *(plan `01ee1688` awaiting approval)* | `backend/models/QuizAttempt.js`, `backend/tests/models.test.js` | `cd backend && npm test` (passing auth, User, Lesson & Quiz checks visible; summary scrolled) |
| 5 | **Automated Testing and Code Refactoring** | **COMPLETED — CODE0 ANALYSIS AND PLANNING REVIEW** *(plan `e82d45e5` awaiting approval)* | `backend/tests/quizzes.test.js`, quiz controller student vs management responses | `cd backend && npm test` (passing auth, User, Lesson & Quiz checks visible; summary scrolled) |

### Activity 1 — Authentication and API Resilience
- **Status:** **COMPLETED — IMPLEMENTED AND VERIFIED**
- **Objective & Task:** Review and harden frontend API communication and session handling (`GET`/`POST`/`PUT`/`DELETE`, `FormData` multipart handling, JWT storage/expiry, concurrent `401` handling, and malformed JSON/abort errors) without altering backend contracts.
- **How Code0 Assisted:** Under an approved Code0 plan, Code0 implemented token-race guards (stale requests cannot clear or overwrite newer sessions), cancellable profile hydration checking the initiating token, explicit token-persistence error surfacing before React state updates, and structured errors for malformed JSON without masking aborts/timeouts. It also added minimal Vitest dev infrastructure (`client/vitest.config.js`, `client.test.js`, `AuthContext.test.jsx`). CodeZero noted `npm audit` reported 8 client dependency vulnerabilities (4 moderate, 1 high, 3 critical) and intentionally did not run remediation.
- **Independent Verification:** Ran `npm --prefix client test` in the VS Code terminal, confirming **2 test files passed (2), 9 tests passed (9)** (`client.test.js`: 5, `AuthContext.test.jsx`: 4; `385 ms`). Production build also completed successfully per task verification.
- **Outcome & Learning:** Strengthened client-side authentication reliability with zero backend contract changes and established automated frontend unit testing.

### Activity 2 — Backend API Development and Debugging
- **Status:** **COMPLETED — READ-ONLY REVIEW**
- **Objective & Task:** Perform a read-only review of backend routes and controllers to identify 3–5 concrete issues or improvement opportunities (file/function, problem, impact, suggested fix) without modifying files.
- **How Code0 Assisted:** Produced a read-only review (`58s · 115k tokens · 36 tools`) identifying:
  1. Non-atomic lesson/linked-quiz deletion risk (partially visible at top of output: suggests transactions where available while keeping file cleanup separate).
  2. Role-wide rather than resource-scoped authorization (`lessons.js` and `tasks.js` check `protect` and `authorize('teacher', 'ngo')` with no creator/owner check).
  3. Missing pagination on list endpoints (`taskController.getPendingReviews`, `getMySubmissions`, `quizController.getMyAttempts`).
  4. Rank-calculation discrepancy between `userController.getMe` (tied users share rank) and `getLeaderboard` (sequential index rank after sorting by points and creation date).
- **Independent Verification:** Reviewed the findings against backend architecture and executed `cd backend && npm test` (`node --test`). Visible suites passed (JWT HS256 pinning, User/Lesson/Quiz/QuizAttempt/Task model validation & indexes, and start of TaskSubmission). *Note: the captured screenshot is scrolled before the final summary line.*
- **Outcome & Learning:** Captured prioritized architectural findings to evaluate separately rather than applying unreviewed changes.

### Activity 3 — React Component Development and Integration
- **Status:** **COMPLETED — CODE0 ANALYSIS AND PLANNING REVIEW** *(proposed plan `c5288dc9` awaiting approval; not implemented as code changes)*
- **Objective & Task:** Review React component architecture across `client/src/{components,pages,context,api,styles}` for reusability, state management/re-renders, API loading/error states, and form handling.
- **How Code0 Assisted:** Identified a focused bug in `QuizTakePage` where a failed attempt-history request was silently treated as an empty history (allowing a previously completed quiz to appear available), plus broader opportunities around `AuthContext` re-renders, form/submission separation, and `Modal` focus management. Submitted plan `Improve quiz history failure handling` (`c5288dc9`) awaiting human approval—no files were modified by Code0 in the captured evidence.
- **Independent Verification:** Ran `npm test` and `npm run build` in `client/`, confirming **7 test files passed (7), 43 tests passed (43)** (`752 ms`) and Vite production build succeeded (`70 modules transformed`, `built in 292 ms`).
- **Outcome & Learning:** Verified current client baseline integrity and surfaced a concrete silent-error edge case for human-approved remediation.

### Activity 4 — Database Integration and Data Validation
- **Status:** **COMPLETED — CODE0 ANALYSIS AND PLANNING REVIEW** *(proposed plan `01ee1688` awaiting approval; not implemented as code changes)*
- **Objective & Task:** Review MongoDB/Mongoose integration for update consistency, validation rules, and error handling while preserving compatibility and avoiding destructive commands or credential exposure.
- **How Code0 Assisted:** Identified that `QuizAttempt` validated `score`, `correctAnswers`, and `totalQuestions` separately—allowing a contradictory percentage to be stored—and submitted plan `Validate quiz attempt score consistency` (`01ee1688`) to enforce mathematical agreement with focused model tests. Code0 explicitly noted that approval was required before editing files or running tests and that its read-only tools did not expose working-tree diff status.
- **Independent Verification:** Executed `cd backend && npm test` (`node --test`); visible JWT, User, Lesson, and Quiz validation suites passed. *Note: screenshot is scrolled before the final summary line; plan `01ee1688` remained awaiting approval.*
- **Outcome & Learning:** Reinforced the value of cross-field schema invariants in Mongoose models and explicit human approval gates before database-layer changes.

### Activity 5 — Automated Testing and Code Refactoring
- **Status:** **COMPLETED — CODE0 ANALYSIS AND PLANNING REVIEW** *(proposed plan `e82d45e5` awaiting approval; not implemented as code changes)*
- **Objective & Task:** Identify one genuine bug or missing regression test through automated testing, explain the issue, preserve API compatibility, and avoid unnecessary dependencies.
- **How Code0 Assisted:** Found a regression-coverage gap between the student-facing quiz response (`GET /api/quizzes/:lessonId`, which must omit `correctAnswer`) and the teacher/NGO management response (`GET /api/quizzes/manage/:lessonId`, which intentionally includes it). Submitted plan `Protect student quiz answer keys` (`e82d45e5`) to add a regression test in `backend/tests/quizzes.test.js`—awaiting approval with zero unapproved edits.
- **Independent Verification:** Executed `cd backend && npm test` (`node --test`); visible JWT, User, Lesson, and Quiz suites passed. *Note: screenshot is scrolled before the final summary line; plan `e82d45e5` remained awaiting approval.*
- **Outcome & Learning:** Highlighted that security-sensitive API contracts (like stripping answer keys) should be locked down with explicit regression tests.

### Responsible AI Usage

Throughout EcoQuest development, Code0 was used as an **engineering assistant—not an autonomous replacement**:
- **Human-in-the-loop approval:** Write actions required an approved plan (as seen in Activity 1); Activities 3–5 remained in *planning/awaiting approval* state without altering files.
- **Read-only scoping & zero credential exposure:** Prompts explicitly prohibited modifying production data, exposing MongoDB/JWT secrets, or running destructive commands.
- **Independent verification:** Every change or baseline check was verified directly via terminal test runs (`npm test`, `npm run build`) and code review.
- **Honest attribution:** Unexecuted plans and scrolled terminal outputs are explicitly labeled rather than overstated or invented.

---

## 🤝 Team

| Name | Role |
| --- | --- |
| Arya Achalkar | Full Stack Developer / Designer |
| Aniket Ingale | Full Stack Developer |

---

## 📄 License

MIT License — Free to use, modify, and distribute with attribution.
