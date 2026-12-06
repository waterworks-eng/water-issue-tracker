import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ward, setWard] = useState('');
  const [error, setError] = useState('');
  const showDemoLogin =
    import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegistering) {
        await register({ name: name.trim(), email: email.trim(), password, ward: ward.trim() });
      } else {
        await login(email, password);
      }
      navigate('/issues');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    }
  };

  const quickLogin = async (demoEmail: string, redirectPath: string) => {
    setError('');
    try {
      await login(demoEmail, 'Password123!');
      navigate(redirectPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <h1>{isRegistering ? 'Create your account' : 'Community Water &amp; Infrastructure Tracker'}</h1>
        <p className="muted">SDG 6 &amp; SDG 11 Civic Issue Reporting Portal</p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="stack">
          {isRegistering && (
            <>
              <label className="field">
                <span>Name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Ward</span>
                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  required
                />
              </label>
            </>
          )}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={isRegistering ? 6 : undefined}
              required
            />
          </label>

          <button type="submit" className="btn btn-primary">
            {isRegistering ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <p className="muted">
          {isRegistering ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setError('');
              setIsRegistering(!isRegistering);
            }}
          >
            {isRegistering ? 'Sign In' : 'Create an account'}
          </button>
        </p>

        {showDemoLogin && (
          <div className="demo-box">
            <p className="small-label">One-Click Demo Logins:</p>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => quickLogin('citizen1@majiwatch.org', '/issues')}
              >
                Citizen
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => quickLogin('tech1@majiwatch.org', '/workbench')}
              >
                Technician
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => quickLogin('admin@majiwatch.org', '/issues')}
              >
                Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}