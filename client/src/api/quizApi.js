import { apiRequest } from './client';

export function getQuizByLessonId(lessonId, options = {}) {
  return apiRequest(`/quizzes/${lessonId}`, {
    method: 'GET',
    auth: false,
    ...options,
  });
}

export function submitQuiz({ quizId, answers }) {
  return apiRequest('/quizzes/submit', {
    method: 'POST',
    body: { quizId, answers },
  });
}

export function getMyQuizAttempts(options = {}) {
  return apiRequest('/quizzes/my-attempts', {
    method: 'GET',
    ...options,
  });
}
