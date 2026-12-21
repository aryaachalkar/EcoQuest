import { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSafeRedirectPath } from '../utils/format';
import { LeafLogoIcon } from '../components/Icons';
import ErrorBanner from '../components/ErrorBanner';

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['#dc2626', '#ef4444', '#f59e0b', '#56c271', '#2d7a38'];
  return { score, label: labels[score], color: colors[score] };
}

export default function AuthPage() {
  const {
    isAuthenticated,
    token,
    user,
    hydrationError,
    login,
    register,
    refreshUser,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = getSafeRedirectPath(location.state?.from, '/dashboard');

  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const [loginForm, setLoginForm] = useState({
    identifier: '',
    password: '',
    role: '',
  });

  const [signupForm, setSignupForm] = useState({
    firstName: '',
    lastName: '',
    schoolName: '',
    classStandard: 7,
    email: '',
    rollNumber: '',
    password: '',
  });

  const passwordStrength = useMemo(
    () => getPasswordStrength(signupForm.password),
    [signupForm.password]
  );

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setApiError(null);
    setFieldErrors({});
    if (!hydrationError) {
      clearSessionNotice();
    }
  }

  async function handleRetryVerification() {
    setRetrying(true);
    setApiError(null);
    try {
      const data = await refreshUser();
      if (data?.user) {
        navigate(redirectTarget, { replace: true });
      }
    } finally {
      setRetrying(false);
    }
  }

  function validateLogin() {
    const errors = {};
    if (!loginForm.identifier.trim()) errors.identifier = 'Email or roll number is required.';
    if (!loginForm.password) errors.password = 'Password is required.';
    return errors;
  }

  function validateSignup() {
    const errors = {};
    if (!signupForm.firstName.trim()) errors.firstName = 'First name is required.';
    if (!signupForm.lastName.trim()) errors.lastName = 'Last name is required.';
    if (!signupForm.schoolName.trim()) errors.schoolName = 'School name is required.';
    if (!Number.isInteger(Number(signupForm.classStandard)) || signupForm.classStandard < 1 || signupForm.classStandard > 10) {
      errors.classStandard = 'Select a class between 1 and 10.';
    }
    if (!EMAIL_REGEX.test(signupForm.email.trim())) errors.email = 'Enter a valid email address.';
    if (!signupForm.rollNumber.trim()) errors.rollNumber = 'Roll number is required.';
    if (signupForm.password.length < 8) errors.password = 'Password must be at least 8 characters.';
    return errors;
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    setApiError(null);
    const errors = validateLogin();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await login({
        identifier: loginForm.identifier.trim(),
        password: loginForm.password,
        role: loginForm.role || undefined,
      });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setApiError({ message: err.message, errors: err.errors || [] });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignupSubmit(event) {
    event.preventDefault();
    setApiError(null);
    const errors = validateSignup();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        ...signupForm,
        firstName: signupForm.firstName.trim(),
        lastName: signupForm.lastName.trim(),
        schoolName: signupForm.schoolName.trim(),
        email: signupForm.email.trim(),
        rollNumber: signupForm.rollNumber.trim(),
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setApiError({ message: err.message, errors: err.errors || [] });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-hero" aria-label="About EcoQuest">
        <div className="auth-brand">
          <div className="auth-logo">
            <LeafLogoIcon size={26} />
          </div>
          <div>
            <div className="auth-brand-name">EcoQuest</div>
            <div className="auth-brand-sub">India&apos;s Eco-Learning Platform</div>
          </div>
        </div>

        <div className="auth-hero-copy">
          <div className="auth-eyebrow">Learn · Act · Earn XP</div>
          <h1>
            Turn climate lessons into <em>real-world</em> impact.
          </h1>
          <p>
            Explore environmental science lessons, take backend-graded quizzes, submit
            photo proof of eco-actions, and climb your school leaderboard.
          </p>
        </div>

        <div className="auth-highlights">
          <div className="auth-highlight">
            <strong>Interactive Lessons</strong>
            <span>Curriculum-aligned chapters</span>
          </div>
          <div className="auth-highlight">
            <strong>Verified Actions</strong>
            <span>Teacher &amp; NGO task reviews</span>
          </div>
          <div className="auth-highlight">
            <strong>Live Rankings</strong>
            <span>Real-time MongoDB XP sync</span>
          </div>
        </div>
      </section>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab${mode === 'login' ? ' active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab${mode === 'signup' ? ' active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Student Sign Up
            </button>
          </div>

          {sessionNotice && (
            <div className="alert alert-info" role="status" style={{ marginBottom: '1rem' }}>
              <span>{sessionNotice}</span>
              <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, flexWrap: 'wrap' }}>
                {hydrationError && token && !user && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleRetryVerification}
                    disabled={retrying}
                  >
                    {retrying ? 'Retrying...' : 'Retry verification'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={clearSessionNotice}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {apiError && (
            <div style={{ marginBottom: '1rem' }}>
              <ErrorBanner
                title={mode === 'login' ? 'Sign in failed' : 'Registration failed'}
                message={apiError.message}
                errors={apiError.errors}
              />
            </div>
          )}

          {mode === 'login' ? (
            <>
              <h2>Welcome back</h2>
              <p className="auth-card-sub">
                Sign in with your email address or roll number.
              </p>

              <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
                <div className="form-field">
                  <label className="form-label" htmlFor="login-identifier">
                    Email or Roll Number
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    className={`form-input${fieldErrors.identifier ? ' invalid' : ''}`}
                    placeholder="e.g. aarav@school.edu or ROLL2025001"
                    autoComplete="username"
                    value={loginForm.identifier}
                    onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.identifier)}
                    aria-describedby={fieldErrors.identifier ? 'login-identifier-err' : undefined}
                  />
                  {fieldErrors.identifier && (
                    <span id="login-identifier-err" className="form-error">
                      {fieldErrors.identifier}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="login-password">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    className={`form-input${fieldErrors.password ? ' invalid' : ''}`}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'login-password-err' : undefined}
                  />
                  {fieldErrors.password && (
                    <span id="login-password-err" className="form-error">
                      {fieldErrors.password}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="login-role">
                    Account Type (optional filter)
                  </label>
                  <select
                    id="login-role"
                    className="form-select"
                    value={loginForm.role}
                    onChange={(e) => setLoginForm({ ...loginForm, role: e.target.value })}
                  >
                    <option value="">Any role</option>
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="ngo">NGO Partner</option>
                  </select>
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                  {submitting ? (
                    <>
                      <span className="spinner spinner-sm" aria-hidden="true" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In to EcoQuest'
                  )}
                </button>
              </form>

              <p className="auth-footer-note">
                New student?{' '}
                <button type="button" className="auth-link-btn" onClick={() => switchMode('signup')}>
                  Create your account
                </button>
              </p>
            </>
          ) : (
            <>
              <h2>Join EcoQuest</h2>
              <p className="auth-card-sub">
                Create a student account. Teacher and NGO accounts are provisioned by administrators.
              </p>

              <form className="auth-form" onSubmit={handleSignupSubmit} noValidate>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="su-firstName">
                      First Name
                    </label>
                    <input
                      id="su-firstName"
                      type="text"
                      className={`form-input${fieldErrors.firstName ? ' invalid' : ''}`}
                      autoComplete="given-name"
                      value={signupForm.firstName}
                      onChange={(e) => setSignupForm({ ...signupForm, firstName: e.target.value })}
                    />
                    {fieldErrors.firstName && <span className="form-error">{fieldErrors.firstName}</span>}
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="su-lastName">
                      Last Name
                    </label>
                    <input
                      id="su-lastName"
                      type="text"
                      className={`form-input${fieldErrors.lastName ? ' invalid' : ''}`}
                      autoComplete="family-name"
                      value={signupForm.lastName}
                      onChange={(e) => setSignupForm({ ...signupForm, lastName: e.target.value })}
                    />
                    {fieldErrors.lastName && <span className="form-error">{fieldErrors.lastName}</span>}
                  </div>

                  <div className="form-field full">
                    <label className="form-label" htmlFor="su-schoolName">
                      School Name
                    </label>
                    <input
                      id="su-schoolName"
                      type="text"
                      className={`form-input${fieldErrors.schoolName ? ' invalid' : ''}`}
                      placeholder="e.g. Pune Municipal High School"
                      value={signupForm.schoolName}
                      onChange={(e) => setSignupForm({ ...signupForm, schoolName: e.target.value })}
                    />
                    {fieldErrors.schoolName && (
                      <span className="form-error">{fieldErrors.schoolName}</span>
                    )}
                  </div>

                  <div className="form-field full">
                    <span className="form-label" id="su-grade-label">
                      Class / Standard
                    </span>
                    <div className="grade-pills" role="group" aria-labelledby="su-grade-label">
                      {GRADES.map((grade) => (
                        <button
                          key={grade}
                          type="button"
                          className={`grade-pill${signupForm.classStandard === grade ? ' selected' : ''}`}
                          aria-pressed={signupForm.classStandard === grade}
                          onClick={() => setSignupForm({ ...signupForm, classStandard: grade })}
                        >
                          {grade}
                        </button>
                      ))}
                    </div>
                    {fieldErrors.classStandard && (
                      <span className="form-error">{fieldErrors.classStandard}</span>
                    )}
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="su-email">
                      Email
                    </label>
                    <input
                      id="su-email"
                      type="email"
                      className={`form-input${fieldErrors.email ? ' invalid' : ''}`}
                      autoComplete="email"
                      value={signupForm.email}
                      onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                    />
                    {fieldErrors.email && <span className="form-error">{fieldErrors.email}</span>}
                  </div>

                  <div className="form-field">
                    <label className="form-label" htmlFor="su-rollNumber">
                      Roll Number
                    </label>
                    <input
                      id="su-rollNumber"
                      type="text"
                      className={`form-input${fieldErrors.rollNumber ? ' invalid' : ''}`}
                      placeholder="e.g. ROLL2026001"
                      value={signupForm.rollNumber}
                      onChange={(e) => setSignupForm({ ...signupForm, rollNumber: e.target.value })}
                    />
                    {fieldErrors.rollNumber && (
                      <span className="form-error">{fieldErrors.rollNumber}</span>
                    )}
                  </div>

                  <div className="form-field full">
                    <label className="form-label" htmlFor="su-password">
                      Password (min. 8 characters)
                    </label>
                    <input
                      id="su-password"
                      type="password"
                      className={`form-input${fieldErrors.password ? ' invalid' : ''}`}
                      autoComplete="new-password"
                      value={signupForm.password}
                      onChange={(e) => {
                        const nextPassword = e.target.value;
                        setSignupForm((prev) => ({ ...prev, password: nextPassword }));
                        if (fieldErrors.password && nextPassword.length >= 8) {
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.password;
                            return next;
                          });
                        }
                      }}
                    />
                    {signupForm.password && (
                      <>
                        <div className="strength-row" aria-hidden="true">
                          {[1, 2, 3, 4].map((segment) => (
                            <div
                              key={segment}
                              className="strength-bar"
                              style={{
                                background:
                                  segment <= passwordStrength.score
                                    ? passwordStrength.color
                                    : '#dce9dc',
                              }}
                            />
                          ))}
                        </div>
                        <span className="form-hint" style={{ color: passwordStrength.color }}>
                          Password strength: {passwordStrength.label}
                        </span>
                      </>
                    )}
                    {fieldErrors.password && <span className="form-error">{fieldErrors.password}</span>}
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                  {submitting ? (
                    <>
                      <span className="spinner spinner-sm" aria-hidden="true" />
                      Creating account...
                    </>
                  ) : (
                    'Create Student Account'
                  )}
                </button>
              </form>

              <p className="auth-footer-note">
                Already have an account?{' '}
                <button type="button" className="auth-link-btn" onClick={() => switchMode('login')}>
                  Sign in
                </button>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
