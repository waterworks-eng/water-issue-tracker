import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Star } from 'lucide-react';
import { apiService } from '../api/client';
import { useAuth } from '../context/useAuth';
import type { IssueReport } from '../types';

export function IssueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [loadResult, setLoadResult] = useState<
    | { id: string; issue: IssueReport }
    | { id: string; error: string }
    | null
  >(null);
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState('');
  const [rateError, setRateError] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);

  useEffect(() => {
    let active = true;
    if (id) {
      apiService.getIssueById(id)
        .then((issue) => {
          if (active) setLoadResult({ id, issue });
        })
        .catch((err: unknown) => {
          if (active) {
            setLoadResult({
              id,
              error: err instanceof Error ? err.message : 'Could not load issue.',
            });
          }
        });
    }
    return () => {
      active = false;
    };
  }, [id]);

  const currentLoadResult =
    id && loadResult?.id === id ? loadResult : null;
  const issue =
    currentLoadResult && 'issue' in currentLoadResult
      ? currentLoadResult.issue
      : null;

  const handleRate = async (e: FormEvent) => {
    e.preventDefault();
    if (!issue) return;
    setRateError('');
    setIsSubmittingRating(true);
    try {
      const updated = await apiService.rateIssue(issue.id, { score, comment });
      setLoadResult({ id: issue.id, issue: updated });
      setComment('');
    } catch (err) {
      setRateError(err instanceof Error ? err.message : 'Could not submit rating.');
    } finally {
      setIsSubmittingRating(false);
    }
  };

  if (!id || !currentLoadResult) {
    if (!id) {
      return (
        <div className="container page">
          <div className="alert-error" role="alert">Issue ID is missing.</div>
          <Link to="/issues" className="back-link">Back to Issue Feed</Link>
        </div>
      );
    }
    return <div className="container page" role="status">Loading issue details…</div>;
  }
  if ('error' in currentLoadResult || !issue) {
    return (
      <div className="container page">
        <div className="alert-error" role="alert">
          {'error' in currentLoadResult ? currentLoadResult.error : 'Issue not found.'}
        </div>
        <Link to="/issues" className="back-link">Back to Issue Feed</Link>
      </div>
    );
  }

  const existingRating = issue.ratings?.find((rating) => rating.userId === user?.id);
  const logs = issue.repairLogs ?? [];

  return (
    <div className="container page">
      <Link to="/issues" className="back-link">
        <ArrowLeft size={16} /> Back to Issue Feed
      </Link>

      <div className="detail-layout">
        <div className="card stack">
          <div className="card-top">
            <span className="ref-code">{issue.ward}</span>
            <span className={`badge status-${issue.status.toLowerCase()}`}>{issue.status}</span>
          </div>
          <h1>{issue.title}</h1>
          <p>{issue.description}</p>

          <div className="meta-table">
            <div>
              <strong>Category:</strong> {issue.category.replace('_', ' ')}
            </div>
            <div>
              <strong>Severity:</strong> {issue.severity}
            </div>
            <div>
              <strong>Ward:</strong> {issue.ward}
            </div>
            <div>
              <strong>Location:</strong> {issue.locationText}
            </div>
            <div>
              <strong>Reported By:</strong> {issue.reporter?.name ?? 'Resident'}
            </div>
            <div>
              <strong>Assigned Crew:</strong> {issue.assignedTech?.name ?? 'Unassigned'}
            </div>
          </div>

          {issue.status === 'RESOLVED' &&
            issue.reporterId === user?.id &&
            user.role === 'CITIZEN' &&
            !existingRating && (
            <form onSubmit={handleRate} className="rating-box stack">
              {rateError && <div className="alert-error" role="alert">{rateError}</div>}
              <h3>
                <Star size={18} /> Verify &amp; Rate This Repair
              </h3>
              <label className="field">
                <span>Rating Score (1 to 5)</span>
                <select value={score} onChange={(e) => setScore(Number(e.target.value))}>
                  <option value={5}>5 - Excellent, completely fixed</option>
                  <option value={4}>4 - Good repair</option>
                  <option value={3}>3 - Acceptable</option>
                  <option value={2}>2 - Needs follow-up</option>
                  <option value={1}>1 - Issue persists</option>
                </select>
              </label>
              <label className="field">
                <span>Feedback Comment</span>
                <input
                  placeholder="Share verification notes..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={isSubmittingRating}>
                {isSubmittingRating ? 'Submitting…' : 'Submit Citizen Rating'}
              </button>
            </form>
          )}

          {existingRating && (
            <div className="alert-success">
              <CheckCircle2 size={16} /> Citizen Verified Rating:{' '}
              <strong>{existingRating.score}/5</strong>
              {existingRating.comment ? ` — ${existingRating.comment}` : ''}
            </div>
          )}
        </div>

        <div className="card stack">
          <h2>
            <Clock size={18} /> Repair Audit Timeline
          </h2>
          <div className="timeline">
            {logs.map((log) => (
              <div key={log.id} className="timeline-item">
                <div className="timeline-dot" />
                <div className="timeline-content">
                  <div className="timeline-header">
                    <strong>{log.statusAfter}</strong>
                    <span className="muted">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                  <p>{log.note || 'Status updated'}</p>
                  <span className="small-label">
                    By {log.author?.name ?? 'Team Member'}
                    {log.author?.role ? ` (${log.author.role})` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}