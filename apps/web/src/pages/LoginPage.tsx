import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      navigate('/issues');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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
        <h1>Community Water &amp; Infrastructure Tracker</h1>
        <p className="muted">SDG 6 &amp; SDG 11 Civic Issue Reporting Portal</p>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="stack">
          <label className="field">
            <span>Email</span>
            <input
              type="email"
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
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          <button type="submit" className="btn btn-primary">
            Sign In
          </button>
        </form>

        <div className="demo-box">
          <p className="small-label">One-Click Demo Logins:</p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => quickLogin('citizen@example.com', '/issues')}
            >
              Citizen (Amina)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => quickLogin('tech@example.com', '/workbench')}
            >
              Technician (Brian)
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => quickLogin('admin@example.com', '/issues')}
            >
              Admin (Grace)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}