import { Link, useNavigate } from 'react-router-dom';
import {
  Droplets,
  LogOut,
  Wrench,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Link to="/" className="brand">
          <Droplets size={22} />
          <span>Water &amp; Infra Tracker</span>
        </Link>

        {user ? (
          <nav className="nav-links">
            <Link to="/issues" className="nav-link">
              <ClipboardList size={16} /> Issue Feed
            </Link>

            {user.role === 'ADMIN' && (
              <Link to="/admin" className="nav-link">
                <ShieldCheck size={16} /> Admin Dashboard
              </Link>
            )}

            {(user.role === 'TECHNICIAN' || user.role === 'ADMIN') && (
              <Link to="/workbench" className="nav-link">
                <Wrench size={16} /> Technician Workbench
              </Link>
            )}

            <span className="role-pill">
              {user.name} · {user.ward} ({user.role})
            </span>

            <button onClick={handleLogout} className="btn btn-outline btn-sm">
              <LogOut size={15} /> Logout
            </button>
          </nav>
        ) : (
          <nav className="nav-links">
            <Link to="/login" className="btn btn-outline btn-sm">
              Sign in
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
