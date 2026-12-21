# EcoQuest Database Schema & Migration Notes

All models use Mongoose with `timestamps: true` (`createdAt`, `updatedAt`). Changes introduced in Phase 3 are **additive and backward-compatible** with existing documents.

---

## Collections Overview

### 1. `users` ([User.js](../backend/models/User.js))
| Field | Type | Validation / Notes |
|---|---|---|
| `firstName` | String | Required, trimmed, max 60 chars |
| `lastName` | String | Required, trimmed, max 60 chars |
| `schoolName` | String | Required, trimmed, max 120 chars |
| `classStandard` | Number | Required, integer, `1`–`10` |
| `email` | String | Required, unique, lowercase, trimmed, max 120 chars, email regex match |
| `rollNumber` | String | Required, unique, uppercase, trimmed, max 30 chars |
| `password` | String | Required, min 8 chars, `select: false`, bcrypt hashed (12 rounds) |
| `role` | String | Enum: `student` (default), `teacher`, `ngo` |
| `totalPoints` | Number | Default `0`, min `0` |

**Indexes:**
- `email` (unique)
- `rollNumber` (unique)
- `{ role: 1, totalPoints: -1, createdAt: 1 }` — accelerates student leaderboard sorting and rank calculation.

---

### 2. `lessons` ([Lesson.js](../backend/models/Lesson.js))
| Field | Type | Validation / Notes |
|---|---|---|
| `title` | String | Required, trimmed, max 120 chars |
| `description` | String | Required, trimmed, max 500 chars |
| `content` | String | Required, trimmed (HTML/rich text) |
| `classStandard` | Number | Required, integer, `1`–`10` |
| `icon` | String | Default `'🌿'`, trimmed, max 16 chars |

**Indexes:**
- `{ classStandard: 1, title: 1 }` — non-unique to avoid breaking legacy duplicate titles.

---

### 3. `quizzes` ([Quiz.js](../backend/models/Quiz.js))
| Field | Type | Validation / Notes |
|---|---|---|
| `lessonId` | ObjectId | Ref `Lesson`, required |
| `title` | String | Required, trimmed, max 120 chars |
| `pointsPerQuestion` | Number | Default `10`, integer, `1`–`100` |
| `questions` | Array | Min 1 question; each has trimmed `questionText`, `options` (min 2 non-empty trimmed strings), and `correctAnswer` (must exist in `options`) |

**Indexes:**
- `{ lessonId: 1 }` — non-unique for compatibility with legacy data; speeds up `GET /api/quizzes/:lessonId`.

---

### 4. `quizattempts` ([QuizAttempt.js](../backend/models/QuizAttempt.js))
| Field | Type | Validation / Notes |
|---|---|---|
| `userId` | ObjectId | Ref `User`, required |
| `quizId` | ObjectId | Ref `Quiz`, required |
| `score` | Number | Required, `0`–`100` |
| `totalQuestions` | Number | Required, integer, min `1` |
| `correctAnswers` | Number | Required, integer, min `0`, must be `<= totalQuestions` |
| `pointsEarned` | Number | Required, min `0` |

**Indexes:**
- `{ userId: 1, quizId: 1 }` (unique) — enforces one attempt per student per quiz, even under concurrent submissions.
- `{ userId: 1, createdAt: -1 }` — speeds up `GET /api/quizzes/my-attempts`.

---

### 5. `tasks` ([Task.js](../backend/models/Task.js))
| Field | Type | Validation / Notes |
|---|---|---|
| `title` | String | Required, trimmed, max 120 chars |
| `description` | String | Required, trimmed, max 1000 chars |
| `pointsReward` | Number | Required, default `50`, integer, `1`–`1000` |
| `difficulty` | String | Enum: `easy`, `medium` (default), `hard` |
| `icon` | String | Default `'🌱'`, trimmed, max 16 chars |

**Indexes:**
- `{ difficulty: 1, createdAt: -1 }` — speeds up task list filtering and sorting.

---

### 6. `tasksubmissions` ([TaskSubmission.js](../backend/models/TaskSubmission.js))
| Field | Type | Validation / Notes |
|---|---|---|
| `userId` | ObjectId | Ref `User`, required |
| `taskId` | ObjectId | Ref `Task`, required |
| `proofImageUrl` | String | Required, trimmed |
| `studentNote` | String | **New in Phase 3.** Optional, trimmed, max 300 chars, default `''` |
| `status` | String | Enum: `pending` (default), `approved`, `rejected` |
| `reviewerNote` | String | Optional, trimmed, max 500 chars, default `''` |
| `submittedAt` | Date | Default `Date.now` |

**Indexes:**
- `{ status: 1, submittedAt: -1 }` — teacher/NGO review queue.
- `{ userId: 1, submittedAt: -1 }` — student submission history.
- `{ userId: 1, taskId: 1, status: 1 }` — duplicate pending/approved check (non-unique so students can resubmit after rejection).

---

## Migration Considerations

1. **Existing `tasksubmissions` documents:** Documents created before Phase 3 will read `studentNote` as `''` via Mongoose default. No backfill script is required, though you may optionally run `db.tasksubmissions.updateMany({ studentNote: { $exists: false } }, { $set: { studentNote: '' } })`.
2. **Existing `users` / `lessons` / `quizzes` / `tasks`:** Verify no legacy records have negative `totalPoints`, non-integer `classStandard`, malformed `email`, or `correctAnswer` values missing from `options` before running updates that trigger `runValidators: true`.
3. **New indexes:** All new indexes are **non-unique** (only the pre-existing `email`, `rollNumber`, and `{ userId, quizId }` indexes are unique), so Mongoose can build them cleanly without failing on legacy duplicates.
4. **Idempotent seeding:** `npm run seed` no longer runs `deleteMany({})`. Existing records are preserved and skipped. In `NODE_ENV=production`, seeding refuses to run unless `ALLOW_PROD_SEED=true` is explicitly set.
5. **Sample submission images:** Seeded `TaskSubmission` records reference `/uploads/sample-*.png` placeholder URLs for testing the review queue UI. Actual uploaded images are stored in `backend/uploads/` and excluded by `.gitignore`.
