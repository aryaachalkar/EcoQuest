import { apiRequest } from './client';

export function getLessons(classStandard, options = {}) {
  return apiRequest('/lessons', {
    method: 'GET',
    auth: false,
    query: classStandard ? { classStandard } : undefined,
    ...options,
  });
}

export function getLessonById(id, options = {}) {
  return apiRequest(`/lessons/${id}`, {
    method: 'GET',
    auth: false,
    ...options,
  });
}

export function createLesson(payload) {
  return apiRequest('/lessons', {
    method: 'POST',
    body: { ...payload, classStandard: Number(payload.classStandard) },
  });
}

export function updateLesson(id, payload) {
  return apiRequest(`/lessons/${id}`, {
    method: 'PUT',
    body: {
      ...payload,
      ...(payload.classStandard !== undefined
        ? { classStandard: Number(payload.classStandard) }
        : {}),
    },
  });
}

export function deleteLesson(id) {
  return apiRequest(`/lessons/${id}`, { method: 'DELETE' });
}
