// ═══════════════════════════════════════════════════════════════
//  Shared Formatting & Session Helpers — utils/format.js
// ═══════════════════════════════════════════════════════════════

const RAW_API_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');
export const SERVER_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

export function getInitials(firstName = '', lastName = '', fallback = 'EQ') {
  const first = String(firstName || '').trim().charAt(0);
  const last = String(lastName || '').trim().charAt(0);
  const combined = `${first}${last}`.toUpperCase();
  return combined || fallback;
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function calculateLevel(points = 0) {
  const xp = Math.max(0, Number(points) || 0);
  const tiers = [
    { level: 1, title: 'Seedling', min: 0, max: 100 },
    { level: 2, title: 'Sprout', min: 100, max: 300 },
    { level: 3, title: 'Eco Learner', min: 300, max: 600 },
    { level: 4, title: 'Green Warrior', min: 600, max: 1000 },
    { level: 5, title: 'Eco Master', min: 1000, max: null },
  ];

  const current =
    tiers.find((tier) => tier.max === null || xp < tier.max) || tiers[tiers.length - 1];

  if (current.max === null) {
    return { ...current, xp, progressPct: 100, nextThreshold: null };
  }

  const span = current.max - current.min;
  const progressPct = Math.min(100, Math.max(0, Math.round(((xp - current.min) / span) * 100)));
  return { ...current, xp, progressPct, nextThreshold: current.max };
}

export function resolveAssetUrl(relativeOrAbsolutePath) {
  if (!relativeOrAbsolutePath) return '';
  if (/^https?:\/\//i.test(relativeOrAbsolutePath)) return relativeOrAbsolutePath;
  const clean = relativeOrAbsolutePath.startsWith('/')
    ? relativeOrAbsolutePath
    : `/${relativeOrAbsolutePath}`;
  return `${SERVER_ORIGIN}${clean}`;
}

export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getRoleLabel(role) {
  if (role === 'teacher') return 'Teacher';
  if (role === 'ngo') return 'NGO Partner';
  return 'Student';
}

function decodeBase64UrlUtf8(segment) {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  if (typeof TextDecoder === 'function') {
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return binary;
}

/**
 * Decodes the JWT payload to check client-side expiry for proactive UX.
 * NOTE: This does NOT verify the signature — the Express backend always verifies JWTs.
 */
export function isJwtExpired(token) {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return true;

  try {
    const payload = JSON.parse(decodeBase64UrlUtf8(parts[1]));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return true;
    }
    if (payload.exp === undefined) return false;
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return true;
    }
    // Treat token as expired 10 seconds before actual exp to prevent mid-request races.
    return Date.now() >= payload.exp * 1000 - 10_000;
  } catch {
    return true;
  }
}

/**
 * Validates that a redirect target is a safe, single-leading-slash relative path.
 * Blocks protocol-relative URLs (//), backslashes, and control characters.
 */
export function getSafeRedirectPath(target, fallback = '/dashboard') {
  if (typeof target !== 'string') return fallback;
  if (!target.startsWith('/') || target.startsWith('//')) return fallback;
  if (target.includes('\\')) return fallback;
  for (let i = 0; i < target.length; i += 1) {
    const code = target.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return fallback;
  }
  return target;
}
