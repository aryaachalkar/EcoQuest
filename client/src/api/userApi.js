import { apiRequest } from './client';

export function getCurrentUser(options = {}) {
  return apiRequest('/users/me', { method: 'GET', ...options });
}

export function updateCurrentUser(payload) {
  return apiRequest('/users/me', {
    method: 'PUT',
    body: {
      ...(payload.firstName !== undefined ? { firstName: payload.firstName } : {}),
      ...(payload.lastName !== undefined ? { lastName: payload.lastName } : {}),
      ...(payload.schoolName !== undefined ? { schoolName: payload.schoolName } : {}),
      ...(payload.classStandard !== undefined
        ? { classStandard: Number(payload.classStandard) }
        : {}),
    },
  });
}

export function getLeaderboard(classStandard, options = {}) {
  return apiRequest('/users/leaderboard', {
    method: 'GET',
    auth: false,
    query: classStandard ? { classStandard } : undefined,
    ...options,
  });
}
