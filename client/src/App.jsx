import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/Layout/AppLayout';
import AuthPage from './pages/AuthPage';
import StagePlaceholderPage from './pages/StagePlaceholderPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <StagePlaceholderPage
                title="Dashboard"
                stage="Stage 2"
                description="Role-based dashboard connected to live MongoDB stats, lessons, tasks, and leaderboard data."
              />
            }
          />
          <Route
            path="/lessons"
            element={
              <StagePlaceholderPage
                title="Lessons"
                stage="Stage 2"
                description="Curriculum lessons with class filtering and teacher/NGO lesson management."
              />
            }
          />
          <Route
            path="/lessons/:id"
            element={
              <StagePlaceholderPage
                title="Lesson Detail"
                stage="Stage 2"
                description="DOMPurify-sanitized lesson viewer with direct quiz launch."
              />
            }
          />
          <Route
            path="/quizzes"
            element={
              <StagePlaceholderPage
                title="Quizzes"
                stage="Stage 2"
                description="Backend-graded interactive quizzes and quiz attempt history."
              />
            }
          />
          <Route
            path="/quizzes/:lessonId"
            element={
              <StagePlaceholderPage
                title="Take Quiz"
                stage="Stage 2"
                description="Interactive quiz session graded directly by POST /api/quizzes/submit."
              />
            }
          />
          <Route
            path="/profile"
            element={
              <StagePlaceholderPage
                title="My Profile"
                stage="Stage 2"
                description="Live user stats, XP level progress bar, and profile editing (PUT /api/users/me)."
              />
            }
          />
          <Route
            path="/tasks"
            element={
              <StagePlaceholderPage
                title="Eco Tasks"
                stage="Stage 3"
                description="Real-world environmental tasks with difficulty filter, submission badges, and teacher/NGO CRUD."
              />
            }
          />
          <Route
            path="/tasks/upload"
            element={
              <StagePlaceholderPage
                title="Upload Proof"
                stage="Stage 3"
                description="Image proof uploader (FormData, max 5 MB) with preview and submission history."
              />
            }
          />
          <Route
            path="/tasks/:taskId/upload"
            element={
              <StagePlaceholderPage
                title="Upload Proof"
                stage="Stage 3"
                description="Submit photo proof for the selected eco-task."
              />
            }
          />
          <Route
            path="/leaderboard"
            element={
              <StagePlaceholderPage
                title="Leaderboard"
                stage="Stage 3"
                description="Live MongoDB leaderboard with top-3 podium, class filter, and rank highlights."
              />
            }
          />

          <Route element={<ProtectedRoute allowedRoles={['teacher', 'ngo']} />}>
            <Route
              path="/reviews"
              element={
                <StagePlaceholderPage
                  title="Review Queue"
                  stage="Stage 3"
                  description="Teacher and NGO submission moderation queue with approval/rejection and XP awards."
                />
              }
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
