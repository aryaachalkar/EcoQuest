# 🌿 EcoQuest — India's Gamified Eco-Learning Platform

> **Video Pitch:** [Watch Demo Video](https://docs.google.com/videos/d/1-IZxaGxpePJSpsio2SNv_DQ8mmWdoxpfYVnujYPjJa8/edit?usp=sharing)
> **Live Deployment (legacy static site):** [eco-quest-gold.vercel.app](https://eco-quest-gold.vercel.app)
> **GitHub Repository:** [github.com/aryaachalkar/EcoQuest](https://github.com/aryaachalkar/EcoQuest)

---

## 🌍 Problem Statement

Environmental education in many Indian schools remains largely theoretical, with limited connection between classroom topics and real-world sustainability action. EcoQuest bridges that gap for students in Classes 1–10 (originally targeting Classes 6–10) by pairing curriculum lessons and backend-graded quizzes with real-world eco-tasks reviewed by teachers and NGO partners.

---

## 🚦 Current Implementation Status

EcoQuest is currently transitioning from a legacy static HTML/CSS/JS frontend (`frontend/`) to a MERN stack (`client/` + `backend/`):

| Area | Status | Details |
| --- | --- | --- |
| **Express + MongoDB API (`backend/`)** | Implemented & unit-tested | 23 REST endpoints across auth, users, lessons, quizzes, tasks, and health check; 6 Mongoose models; idempotent seeder; JWT (HS256) auth, role guards, rate limiting, security headers, and upload validation. |
| **React + Vite Auth Shell (`client/`)** | Implemented & unit-tested | `/login` (`AuthPage`), session hydration, JWT expiry handling, API client, `ProtectedRoute`, `AppLayout`, `Sidebar`, and `Topbar`. |
| **React Stage 2 Routes (`client/`)** | Placeholder (`StagePlaceholderPage`) | `/dashboard`, `/lessons`, `/lessons/:id`, `/quizzes`, `/quizzes/:lessonId`, and `/profile` are currently shell placeholders. |
| **React Stage 3 Routes (`client/`)** | Placeholder (`StagePlaceholderPage`) | `/tasks`, `/tasks/upload`, `/tasks/:taskId/upload`, `/leaderboard`, and `/reviews` are currently shell placeholders. |
| **Legacy Static Frontend (`frontend/`)** | Preserved | Existing static HTML/CSS/JS pages remain in `frontend/` and are served by Express only when `client/dist/` does not exist. |

> **Verification Note:** Automated unit tests pass for both `backend/` (`npm test`, 40 tests) and `client/` (`npm test`, 31 tests), and `client/` builds cleanly (`npm run build`). Live MongoDB Atlas integration testing and end-to-end authenticated browser verification have **not** been completed in the latest review.

---

## 🏗️ System Architecture

```mermaid
graph TB
    subgraph Client["React + Vite Frontend (client/)"]
        AUTHUI["AuthPage (/login)"]
        SHELL["AppLayout + ProtectedRoute"]
        STUBS["Stage 2 & 3 Route Shells<br/>(StagePlaceholderPage)"]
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
    SHELL --> STUBS
    API -->|"Vite proxy in dev (:5173 → :5000)<br/>or same-origin in prod"| SEC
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
│   │   ├── pages/               # AuthPage + StagePlaceholderPage + tests
│   │   ├── styles/              # CSS tokens, global, layout, component styles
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
| `GET` | `/api/quizzes/:lessonId` | Public | Returns the quiz for a lesson (validates MongoDB ObjectId). |
| `POST` | `/api/quizzes/submit` | Authenticated | Submits `quizId` and `answers` (`[{ questionId, selectedAnswer }]`) for backend grading. |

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

> **Repository Hygiene Note:** Although `.gitignore` excludes `backend/.env` and `backend/node_modules/`, both were committed in an earlier Git revision (`dd65046`) and remain tracked until removed from the Git index. Treat any credentials previously committed in `backend/.env` as exposed and rotate them.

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

## 🤝 Team

| Name | Role |
| --- | --- |
| Arya Achalkar | Full Stack Developer / Designer |
| Aniket Ingale | Full Stack Developer |

---

## 📄 License

MIT License — Free to use, modify, and distribute with attribution.
