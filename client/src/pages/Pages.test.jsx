import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../context/AuthContext';
import * as lessonApi from '../api/lessonApi';
import * as quizApi from '../api/quizApi';
import * as taskApi from '../api/taskApi';
import * as userApi from '../api/userApi';
import DashboardPage from './DashboardPage';
import LessonDetailPage from './LessonDetailPage';
import QuizTakePage from './QuizTakePage';
import TasksPage from './TasksPage';
import UploadProofPage from './UploadProofPage';
import LeaderboardPage from './LeaderboardPage';
import ReviewQueuePage from './ReviewQueuePage';
import ProfilePage from './ProfilePage';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../api/lessonApi', () => ({
  getLessons: vi.fn(),
  getLessonById: vi.fn(),
  createLesson: vi.fn(),
  updateLesson: vi.fn(),
  deleteLesson: vi.fn(),
}));
vi.mock('../api/quizApi', () => ({
  getQuizByLessonId: vi.fn(),
  submitQuiz: vi.fn(),
  getMyQuizAttempts: vi.fn(),
  getQuizForManagement: vi.fn(),
  createQuiz: vi.fn(),
  updateQuiz: vi.fn(),
  deleteQuiz: vi.fn(),
}));
vi.mock('../api/taskApi', () => ({
  getTasks: vi.fn(),
  getTaskById: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
  getMySubmissions: vi.fn(),
  uploadTaskProof: vi.fn(),
  getPendingReviews: vi.fn(),
  reviewSubmission: vi.fn(),
}));
vi.mock('../api/userApi', () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  getLeaderboard: vi.fn(),
}));

async function flushPromises() {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve();
  }
}

describe('Restored EcoQuest MERN Pages', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
    globalThis.URL.revokeObjectURL = vi.fn();
  });

  afterEach(async () => {
    if (root) await act(async () => root.unmount());
    container?.remove();
    vi.clearAllMocks();
  });

  it('DashboardPage renders student greeting, live XP stats, lessons, tasks, and leaderboard', async () => {
    useAuth.mockReturnValue({
      user: { id: 'u1', firstName: 'Aarav', lastName: 'Sharma', role: 'student', classStandard: 7, totalPoints: 320 },
      stats: { tasksCompleted: 2, tasksPending: 1, tasksRejected: 0, quizzesCompleted: 1, totalQuizzes: 3, rank: 4 },
      refreshUser: vi.fn(),
    });
    lessonApi.getLessons.mockResolvedValue({
      lessons: [{ _id: 'l1', title: 'Forests: Our Lifeline', classStandard: 7, icon: '🌳', quiz: { id: 'q1', questionCount: 5, maxPoints: 50 } }],
    });
    taskApi.getTasks.mockResolvedValue({
      tasks: [{ _id: 't1', title: 'Plant a Sapling', pointsReward: 100, difficulty: 'medium', icon: '🌱' }],
    });
    userApi.getLeaderboard.mockResolvedValue({
      leaderboard: [{ id: 'u2', rank: 1, firstName: 'Ananya', lastName: 'Singh', name: 'Ananya Singh', schoolName: 'St. Mary', classStandard: 9, totalPoints: 510 }],
    });
    taskApi.getMySubmissions.mockResolvedValue({ submissions: [] });

    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(DashboardPage)));
      await flushPromises();
    });

    expect(container.textContent).toContain('Welcome back, Aarav!');
    expect(container.textContent).toContain('320');
    expect(container.textContent).toContain('#4');
    expect(container.textContent).toContain('Forests: Our Lifeline');
    expect(container.textContent).toContain('Plant a Sapling');
    expect(container.textContent).toContain('Ananya Singh');
  });

  it('LessonDetailPage sanitizes lesson HTML with DOMPurify and strips script tags', async () => {
    useAuth.mockReturnValue({ user: { id: 'u1', role: 'student' } });
    lessonApi.getLessonById.mockResolvedValue({
      lesson: {
        _id: 'l1',
        title: 'Clean Water',
        description: 'Learn water conservation',
        classStandard: 7,
        icon: '💧',
        content: '<h2>Water Cycle</h2><p>Save water.</p><script>window.hacked=true</script>',
        quiz: { id: 'q1', title: 'Water Quiz', questionCount: 3, maxPoints: 30 },
      },
    });
    lessonApi.getLessons.mockResolvedValue({ lessons: [{ _id: 'l1', title: 'Clean Water' }] });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/lessons/l1'] },
          createElement(Routes, null, createElement(Route, { path: '/lessons/:id', element: createElement(LessonDetailPage) }))
        )
      );
      await flushPromises();
    });

    expect(container.textContent).toContain('Water Cycle');
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('Take Lesson Quiz (30 XP)');
  });

  it('QuizTakePage allows selecting answers, submits to backend, and displays graded results', async () => {
    const refreshUser = vi.fn().mockResolvedValue({});
    useAuth.mockReturnValue({ user: { id: 'u1', role: 'student' }, refreshUser });
    quizApi.getQuizByLessonId.mockResolvedValue({
      quiz: {
        _id: 'q1',
        title: 'Forests Quiz',
        lessonId: 'l1',
        pointsPerQuestion: 10,
        totalQuestions: 1,
        questions: [{ _id: 'que1', questionText: 'What do trees produce?', options: ['Oxygen', 'Plastic'] }],
      },
    });
    quizApi.getMyQuizAttempts.mockResolvedValue({ attempts: [] });
    quizApi.submitQuiz.mockResolvedValue({
      success: true,
      message: 'Quiz completed! You scored 100%',
      score: 100,
      correctAnswers: 1,
      totalQuestions: 1,
      pointsEarned: 10,
      totalPoints: 330,
      results: [{ questionId: 'que1', questionText: 'What do trees produce?', studentAnswer: 'Oxygen', correctAnswer: 'Oxygen', isCorrect: true }],
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/quizzes/l1'] },
          createElement(Routes, null, createElement(Route, { path: '/quizzes/:lessonId', element: createElement(QuizTakePage) }))
        )
      );
      await flushPromises();
    });

    const oxygenBtn = Array.from(container.querySelectorAll('button.quiz-option')).find((b) =>
      b.textContent.includes('Oxygen')
    );
    await act(async () => {
      oxygenBtn.click();
    });

    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flushPromises();
    });

    expect(quizApi.submitQuiz).toHaveBeenCalledWith({
      quizId: 'q1',
      answers: [{ questionId: 'que1', selectedAnswer: 'Oxygen' }],
    });
    expect(refreshUser).toHaveBeenCalledOnce();
    expect(container.textContent).toContain('Quiz completed! You scored 100%');
    expect(container.textContent).toContain('+10 XP');
  });

  it('TasksPage shows student submission status badges and Upload Proof links', async () => {
    useAuth.mockReturnValue({ user: { id: 'u1', role: 'student' } });
    taskApi.getTasks.mockResolvedValue({
      tasks: [
        { _id: 't1', title: 'Tree Planting', description: 'Plant a sapling', pointsReward: 100, difficulty: 'easy', icon: '🌳' },
        { _id: 't2', title: 'Compost Pit', description: 'Build compost', pointsReward: 150, difficulty: 'hard', icon: '♻️' },
      ],
    });
    taskApi.getMySubmissions.mockResolvedValue({
      submissions: [{ _id: 's1', taskId: 't1', status: 'approved' }],
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(TasksPage)));
      await flushPromises();
    });

    expect(container.textContent).toContain('Tree Planting');
    expect(container.textContent).toContain('Verified');
    expect(container.textContent).toContain('Upload Proof');
  });

  it('UploadProofPage rejects non-image files and uploads valid image files', async () => {
    taskApi.getTasks.mockResolvedValue({
      tasks: [{ _id: 't1', title: 'Plant a Tree', description: 'Take a photo', pointsReward: 100, difficulty: 'easy', icon: '🌱' }],
    });
    taskApi.getMySubmissions.mockResolvedValue({ submissions: [] });
    taskApi.uploadTaskProof.mockResolvedValue({
      success: true,
      message: 'Proof uploaded successfully! Awaiting teacher review.',
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/tasks/t1/upload'] },
          createElement(Routes, null, createElement(Route, { path: '/tasks/:taskId/upload', element: createElement(UploadProofPage) }))
        )
      );
      await flushPromises();
    });

    const input = container.querySelector('input[type="file"]');
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    Object.defineProperty(input, 'files', { value: [badFile], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Only image files (JPEG, PNG, GIF, WebP) are allowed.');

    const goodFile = new File(['png'], 'proof.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [goodFile], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flushPromises();
    });

    expect(taskApi.uploadTaskProof).toHaveBeenCalledOnce();
    expect(container.textContent).toContain('Proof uploaded successfully!');
  });

  it('LeaderboardPage displays podium and highlights the signed-in student', async () => {
    useAuth.mockReturnValue({ user: { id: 'u2', role: 'student' } });
    userApi.getLeaderboard.mockResolvedValue({
      leaderboard: [
        { id: 'u1', rank: 1, firstName: 'Ananya', lastName: 'Singh', name: 'Ananya Singh', schoolName: 'St. Mary', classStandard: 9, totalPoints: 510, tasksCompleted: 3, quizzesCompleted: 2 },
        { id: 'u2', rank: 2, firstName: 'Priya', lastName: 'Patel', name: 'Priya Patel', schoolName: 'DPS', classStandard: 8, totalPoints: 450, tasksCompleted: 2, quizzesCompleted: 2 },
      ],
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(LeaderboardPage)));
      await flushPromises();
    });

    expect(container.textContent).toContain('Top Eco Champions Podium');
    expect(container.textContent).toContain('Ananya Singh');
    expect(container.querySelector('tr.is-me').textContent).toContain('Priya Patel');
  });

  it('ReviewQueuePage lets teachers approve pending submissions', async () => {
    taskApi.getPendingReviews.mockResolvedValue({
      submissions: [
        {
          _id: 's1',
          status: 'pending',
          proofImageUrl: '/uploads/sample.png',
          submittedAt: '2026-12-21T00:00:00.000Z',
          userId: { firstName: 'Aarav', lastName: 'Sharma', rollNumber: 'ROLL2025001', classStandard: 7, schoolName: 'PMHS' },
          taskId: { title: 'Tree Planting', pointsReward: 100, icon: '🌳' },
        },
      ],
    });
    taskApi.reviewSubmission.mockResolvedValue({
      success: true,
      submission: { id: 's1', status: 'approved', pointsAwarded: 100 },
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(ReviewQueuePage)));
      await flushPromises();
    });

    const approveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Approve (+100 XP)')
    );
    await act(async () => {
      approveBtn.click();
      await flushPromises();
    });

    expect(taskApi.reviewSubmission).toHaveBeenCalledWith('s1', {
      status: 'approved',
      reviewerNote: '',
    });
    expect(container.textContent).toContain('+100 XP awarded');
  });

  it('ProfilePage saves profile edits through PUT /api/users/me', async () => {
    const applyUserUpdate = vi.fn();
    useAuth.mockReturnValue({
      user: {
        id: 'u1',
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: 'aarav@school.edu',
        rollNumber: 'ROLL2025001',
        schoolName: 'Old School',
        classStandard: 7,
        role: 'student',
        totalPoints: 320,
      },
      stats: { rank: 3, quizzesCompleted: 2, totalQuizzes: 3, tasksCompleted: 1, tasksPending: 0 },
      applyUserUpdate,
      refreshUser: vi.fn(),
    });
    userApi.updateCurrentUser.mockResolvedValue({
      success: true,
      user: { id: 'u1', firstName: 'Aarav', lastName: 'Sharma', schoolName: 'New School', classStandard: 7, role: 'student', totalPoints: 320 },
    });

    await act(async () => {
      root.render(createElement(MemoryRouter, null, createElement(ProfilePage)));
      await flushPromises();
    });

    const schoolInput = container.querySelector('#prof-school');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(schoolInput, 'New School');
      schoolInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flushPromises();
    });

    expect(userApi.updateCurrentUser).toHaveBeenCalledWith({
      firstName: 'Aarav',
      lastName: 'Sharma',
      schoolName: 'New School',
      classStandard: 7,
    });
    expect(applyUserUpdate).toHaveBeenCalledOnce();
    expect(container.textContent).toContain('Profile updated successfully.');
  });
});
