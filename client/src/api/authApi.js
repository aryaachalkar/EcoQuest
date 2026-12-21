import { apiRequest } from './client';

export function registerStudent(payload) {
  return apiRequest('/auth/register', {
    method: 'POST',
    auth: false,
    body: {
      firstName: payload.firstName,
      lastName: payload.lastName,
      schoolName: payload.schoolName,
      classStandard: Number(payload.classStandard),
      email: payload.email,
      rollNumber: payload.rollNumber,
      password: payload.password,
    },
  });
}

export function loginUser({ identifier, password, role }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    auth: false,
    body: {
      identifier,
      password,
      ...(role ? { role } : {}),
    },
  });
}
