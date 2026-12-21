import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/Layout/AppLayout';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import LessonsPage from './pages/LessonsPage';
import LessonDetailPage from './pages/LessonDetailPage';
import QuizzesPage from './pages/QuizzesPage';
import QuizTakePage from './pages/QuizTakePage';
import TasksPage from './pages/TasksPage';
import UploadProofPage from './pages/UploadProofPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ReviewQueuePage from './pages/ReviewQueuePage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/lessons" element={<LessonsPage />} />
          <Route path="/lessons/:id" element={<LessonDetailPage />} />
          <Route path="/quizzes" element={<QuizzesPage />} />
          <Route path="/quizzes/:lessonId" element={<QuizTakePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/tasks/upload" element={<UploadProofPage />} />
          <Route path="/tasks/:taskId/upload" element={<UploadProofPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />

          <Route element={<ProtectedRoute allowedRoles={['teacher', 'ngo']} />}>
            <Route path="/reviews" element={<ReviewQueuePage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
