import { ArrowRight, ClipboardList, Droplets, MapPin, PlusCircle, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export function HomePage() {
  const { user } = useAuth();
  const canUseWorkbench =
    user?.role === 'TECHNICIAN' || user?.role === 'ADMIN';
  const reportPath = user ? '/issues/new' : '/login';
  const feedPath = user ? '/issues' : '/login';
  const explorePath = user ? feedPath : '#home-options';

  return (
    <main className="container home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="home-eyebrow">
            <Droplets size={17} /> Community Water &amp; Infrastructure Tracker
          </span>
          <h1>Better water services start with being heard.</h1>
          <p>
            Report local water and infrastructure problems, follow repair
            progress, and help your community focus on what needs attention.
          </p>
          <div className="home-actions">
            <Link to={reportPath} className="btn btn-primary">
              {user ? 'Report an issue' : 'Get started'}
              <ArrowRight size={17} />
            </Link>
            <Link to={explorePath} className="btn btn-outline">
              {user ? 'Browse issues' : 'Explore options'}
            </Link>
          </div>
          {!user && (
            <p className="home-note">
              Sign in to submit reports and follow repair updates. Demo accounts
              are available on the sign-in page.
            </p>
          )}
        </div>

        <aside className="home-visual" aria-label="How issue reporting works">
          <div className="home-visual-icon">
            <MapPin size={30} />
          </div>
          <p className="home-visual-title">From report to repair</p>
          <ol className="home-steps">
            <li><span>1</span> Share what needs fixing</li>
            <li><span>2</span> Follow the repair timeline</li>
            <li><span>3</span> Confirm the work is done</li>
          </ol>
        </aside>
      </section>

      <section
        id="home-options"
        className="home-options"
        aria-labelledby="home-options-heading"
      >
        <div className="home-options-heading">
          <div>
            <p className="home-eyebrow">Choose an option</p>
            <h2 id="home-options-heading">How can we help?</h2>
          </div>
          {user && <span className="home-greeting">Welcome, {user.name}</span>}
        </div>

        <div className="home-option-grid">
          <Link to={reportPath} className="home-option">
            <span className="home-option-icon"><PlusCircle size={21} /></span>
            <span className="home-option-content">
              <strong>Report an issue</strong>
              <span>Tell the response team about a water or infrastructure problem.</span>
            </span>
            <ArrowRight size={18} className="home-option-arrow" />
          </Link>

          <Link to={feedPath} className="home-option">
            <span className="home-option-icon"><ClipboardList size={21} /></span>
            <span className="home-option-content">
              <strong>Track community issues</strong>
              <span>See reports, current status, and repair progress.</span>
            </span>
            <ArrowRight size={18} className="home-option-arrow" />
          </Link>

          {(canUseWorkbench || !user) && (
            <Link
              to={canUseWorkbench ? '/workbench' : '/login'}
              className="home-option"
            >
              <span className="home-option-icon"><Wrench size={21} /></span>
              <span className="home-option-content">
                <strong>Staff workbench</strong>
                <span>
                  {canUseWorkbench
                    ? 'Review assigned work and update repair progress.'
                    : 'For technicians and administrators.'}
                </span>
              </span>
              <ArrowRight size={18} className="home-option-arrow" />
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
