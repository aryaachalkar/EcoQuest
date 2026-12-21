import { apiRequest } from './client';

export function getTasks(difficulty, options = {}) {
  return apiRequest('/tasks', {
    method: 'GET',
    auth: false,
    query: difficulty ? { difficulty } : undefined,
    ...options,
  });
}

export function getTaskById(id, options = {}) {
  return apiRequest(`/tasks/${id}`, {
    method: 'GET',
    auth: false,
    ...options,
  });
}

export function createTask(payload) {
  return apiRequest('/tasks', {
    method: 'POST',
    body: { ...payload, pointsReward: Number(payload.pointsReward) },
  });
}

export function updateTask(id, payload) {
  return apiRequest(`/tasks/${id}`, {
    method: 'PUT',
    body: {
      ...payload,
      ...(payload.pointsReward !== undefined
        ? { pointsReward: Number(payload.pointsReward) }
        : {}),
    },
  });
}

export function deleteTask(id) {
  return apiRequest(`/tasks/${id}`, { method: 'DELETE' });
}

export function getMySubmissions(options = {}) {
  return apiRequest('/tasks/my-submissions', {
    method: 'GET',
    ...options,
  });
}

export function uploadTaskProof({ taskId, file, notes }) {
  const formData = new FormData();
  formData.append('taskId', taskId);
  formData.append('proofImage', file);
  if (notes && notes.trim()) {
    formData.append('notes', notes.trim());
  }

  return apiRequest('/tasks/upload-proof', {
    method: 'POST',
    body: formData,
    timeoutMs: 30_000,
  });
}

export function getPendingReviews(status = 'pending', options = {}) {
  return apiRequest('/tasks/pending-reviews', {
    method: 'GET',
    query: status ? { status } : undefined,
    ...options,
  });
}

export function reviewSubmission(submissionId, { status, reviewerNote }) {
  return apiRequest(`/tasks/review/${submissionId}`, {
    method: 'PUT',
    body: { status, reviewerNote: reviewerNote || '' },
  });
}
