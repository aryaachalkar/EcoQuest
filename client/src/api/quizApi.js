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

export function getQuizForManagement(lessonId, options = {}) {
  return apiRequest(`/quizzes/manage/${lessonId}`, {
    method: 'GET',
    ...options,
  });
}

export function createQuiz(payload) {
  return apiRequest('/quizzes', {
    method: 'POST',
    body: {
      ...payload,
      ...(payload.pointsPerQuestion !== undefined
        ? { pointsPerQuestion: Number(payload.pointsPerQuestion) }
        : {}),
    },
  });
}

export function updateQuiz(id, payload) {
  return apiRequest(`/quizzes/${id}`, {
    method: 'PUT',
    body: {
      ...payload,
      ...(payload.pointsPerQuestion !== undefined
        ? { pointsPerQuestion: Number(payload.pointsPerQuestion) }
        : {}),
    },
  });
}

export function deleteQuiz(id) {
  return apiRequest(`/quizzes/${id}`, { method: 'DELETE' });
}
