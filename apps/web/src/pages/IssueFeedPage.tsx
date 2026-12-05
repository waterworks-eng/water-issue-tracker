import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, MapPin, AlertTriangle, ThumbsUp } from 'lucide-react';
import { apiService } from '../api/client';
import { useAuth } from '../context/useAuth';
import type {
  IssueCategory,
  IssueReport,
  IssueStatus,
  Severity,
} from '../types';

const CATEGORIES: IssueCategory[] = [
  'BOREHOLE',
  'BURST_PIPE',
  'BLOCKED_DRAINAGE',
  'WATER_QUALITY',
  'VALVE_LEAK',
];

const WARDS = ['Ward 1 - Central', 'Ward 2 - East', 'Ward 3 - West'];

export function IssueFeedPage({
  initialShowForm = false,
}: {
  initialShowForm?: boolean;
}) {
  const { user } = useAuth();
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'ALL'>('ALL');
  const [showForm, setShowForm] = useState(initialShowForm);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [upvotingIds, setUpvotingIds] = useState<string[]>([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('BURST_PIPE');
  const [severity, setSeverity] = useState<Severity>('HIGH');
  const [locationText, setLocationText] = useState('');
  const [ward, setWard] = useState<string>(user?.ward || 'Ward 1 - Central');

  useEffect(() => {
    let active = true;
    apiService.getIssues()
      .then((result) => {
        if (active) setIssues(result);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Could not load issues.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setActionError('');
    setIsSubmitting(true);
    try {
      const created = await apiService.createIssue({
        title,
        description,
        category,
        severity,
        locationText,
        ward,
      });
      setIssues((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
      setLocationText('');
      setShowForm(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not submit issue.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpvote = async (issueId: string) => {
    if (upvotingIds.includes(issueId)) return;
    setActionError('');
    setUpvotingIds((prev) => [...prev, issueId]);
    try {
      const updated = await apiService.upvoteIssue(issueId);
      setIssues((prev) => prev.map((item) => (item.id === issueId ? updated : item)));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update vote.');
    } finally {
      setUpvotingIds((prev) => prev.filter((id) => id !== issueId));
    }
  };

  const filtered = issues.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.id.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.locationText.toLowerCase().includes(q) ||
      item.ward.toLowerCase().includes(q);
    const matchesWard = wardFilter === 'ALL' || item.ward === wardFilter;
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const matchesCat = categoryFilter === 'ALL' || item.category === categoryFilter;
    return matchesSearch && matchesWard && matchesStatus && matchesCat;
  });

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <h1>Community Infrastructure Issues</h1>
          <p className="muted">Track reported water, drainage, and civic repairs in real time.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>
          <PlusCircle size={18} /> {showForm ? 'Close Form' : 'Report New Issue'}
        </button>
      </div>

      {actionError && <div className="alert-error" role="alert">{actionError}</div>}
      {loadError && <div className="alert-error" role="alert">{loadError}</div>}

      {showForm && (
        <form onSubmit={handleCreate} className="card stack form-panel">
          <h2>Report an Infrastructure Issue</h2>
          <div className="grid-2">
            <label className="field">
              <span>Issue Title</span>
              <input
                placeholder="e.g., Burst main pipe near Gate B"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Location / Landmark</span>
              <input
                placeholder="e.g., Market Road Junction"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Ward</span>
              <select value={ward} onChange={(e) => setWard(e.target.value)}>
                {WARDS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Severity</span>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </label>
          </div>
          <label className="field">
            <span>Description</span>
            <textarea
              rows={3}
              placeholder="Describe the leak severity, road impact, or hazards..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'Submit Report'}
          </button>
        </form>
      )}

      <div className="filters-bar card">
        <div className="search-box">
          <Search size={16} />
          <input
            placeholder="Search by ID, title, ward, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)}>
          <option value="ALL">All Wards</option>
          {WARDS.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as IssueStatus | 'ALL')}
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="ASSIGNED">ASSIGNED</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'ALL')}
        >
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p role="status">Loading issues…</p>
      ) : filtered.length === 0 ? (
        <p>No issues match your filters.</p>
      ) : (
        <div className="issue-grid">
          {filtered.map((issue) => (
            <div key={issue.id} className="card issue-card">
              <div className="card-top">
                <span className="ref-code">{issue.ward}</span>
                <span className={`badge status-${issue.status.toLowerCase()}`}>{issue.status}</span>
              </div>
              <Link to={`/issues/${issue.id}`}>
                <h3>{issue.title}</h3>
              </Link>
              <p className="muted line-clamp">{issue.description}</p>
              <div className="card-meta">
                <span>
                  <MapPin size={14} /> {issue.locationText}
                </span>
                <span className={`priority-${issue.severity.toLowerCase()}`}>
                  <AlertTriangle size={14} /> {issue.severity}
                </span>
              </div>
              <div className="card-footer">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleUpvote(issue.id)}
                  disabled={upvotingIds.includes(issue.id)}
                  aria-label={`Upvote ${issue.title}`}
                >
                  <ThumbsUp size={14} /> {issue.upvoteCount}
                </button>
                <Link to={`/issues/${issue.id}`} className="nav-link">
                  View Details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}