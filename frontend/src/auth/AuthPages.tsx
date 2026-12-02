import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from './AuthContext';
import { safeNext } from './RequireAuth';
import { Field } from '../components/Field';

type Mode = 'login' | 'register';

/**
 * Login and register share one form component: same layout, same error handling.
 * Field messages come from the API's `fields` object (e.g. { email: "already taken" }).
 */
export function AuthPage({ mode }: { mode: Mode }) {
  const { user, login, register } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Light client checks; the server stays the authority.
    const local: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) local.email = 'Enter a valid email.';
    if (mode === 'register' && password.length < 8) local.password = 'At least 8 characters.';
    if (mode === 'login' && !password) local.password = 'Enter your password.';
    if (mode === 'register' && !displayName.trim()) local.displayName = 'Enter a display name.';
    setFields(local);
    setError(null);
    if (Object.keys(local).length) return;

    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, displayName.trim());
      navigate(next, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFields(err.fields);
        if (err.code === 'invalid_credentials') setError('Wrong email or password.');
        else if (err.code === 'email_taken') setFields({ ...err.fields, email: err.fields.email ?? 'This email is already registered.' });
        else if (!Object.keys(err.fields).length) setError(err.message);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const nextQuery = params.get('next') ? `?next=${encodeURIComponent(next)}` : '';
  return (
    <div className="container page auth">
      <form className="panel auth__card" onSubmit={submit} noValidate>
        <h1 className="page-title">{mode === 'login' ? 'Log in' : 'Create an account'}</h1>
        {params.get('next') === '/checkout' && <p className="form-note">Log in or register to finish your purchase. Your cart is saved.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}

        {mode === 'register' && (
          <Field id="displayName" label="Display name" error={fields.displayName}>
            <input id="displayName" className="input" autoComplete="nickname" value={displayName}
              onChange={(e) => setDisplayName(e.target.value)} aria-invalid={!!fields.displayName} aria-describedby="displayName-err" />
          </Field>
        )}
        <Field id="email" label="Email" error={fields.email}>
          <input id="email" className="input" type="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} aria-invalid={!!fields.email} aria-describedby="email-err" />
        </Field>
        <Field id="password" label="Password" error={fields.password}>
          <input id="password" className="input" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!fields.password} aria-describedby="password-err" />
        </Field>

        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Register'}
        </button>
        <p className="auth__switch">
          {mode === 'login' ? (
            <>No account? <Link className="link-accent" to={`/register${nextQuery}`}>Register</Link></>
          ) : (
            <>Already have an account? <Link className="link-accent" to={`/login${nextQuery}`}>Log in</Link></>
          )}
        </p>
      </form>
    </div>
  );
}
