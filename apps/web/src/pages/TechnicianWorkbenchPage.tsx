import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, CheckCircle } from 'lucide-react';
import { apiService } from '../api/client';
import { useAuth } from '../context/useAuth';
import type { IssueReport, IssueStatus, Role } from '../types';

export function TechnicianWorkbenchPage() {
  const { user } = useAuth();
  const [loadResult, setLoadResult] = useState<
    | { userId: string | undefined; role: Role | undefined; issues: IssueReport[] }
    | { userId: string | undefined; role: Role | undefined; error: string }
    | null
  >(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState('');
  const [updatingIssueId, setUpdatingIssueId] = useState<string | null>(null);
  const userId = user?.id;
  const role = user?.role;

  useEffect(() => {
    let active = true;
    apiService.getIssues()
      .then((all) => {
        if (active) {
          setLoadResult({
            userId,
            role,
            issues: role === 'ADMIN'
              ? all
              : all.filter((item) => item.assignedTechId === userId),
          });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadResult({
            userId,
            role,
            error: err instanceof Error ? err.message : 'Could not load work items.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [userId, role]);

  const currentLoadResult =
    loadResult && loadResult.userId === userId && loadResult.role === role
      ? loadResult
      : null;
  const isLoading = !currentLoadResult;
  const loadError =
    currentLoadResult && 'error' in currentLoadResult
      ? currentLoadResult.error
      : '';
  const issues =
    currentLoadResult && 'issues' in currentLoadResult
      ? currentLoadResult.issues
      : [];

  const handleTransition = async (issueId: string, nextStatus: IssueStatus) => {
    if (!user) return;
    const note = notes[issueId]?.trim() || `Marked as ${nextStatus} by field crew.`;
    setActionError('');
    setUpdatingIssueId(issueId);
    try {
      const updated = await apiService.updateIssueStatus(issueId, {
        status: nextStatus,
        note,
      });
      setLoadResult((current) => {
        if (!current || !('issues' in current)) return current;
        return {
          ...current,
          issues: current.issues.map((item) => (item.id === issueId ? updated : item)),
        };
      });
      setNotes((prev) => ({ ...prev, [issueId]: '' }));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update issue status.');
    } finally {
      setUpdatingIssueId(null);
    }
  };

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <h1>
            <Wrench size={22} /> Technician Field Workbench
          </h1>
          <p className="muted">Update active repair progress and log completion notes.</p>
        </div>
      </div>

      {loadError && <div className="alert-error" role="alert">{loadError}</div>}
      {actionError && <div className="alert-error" role="alert">{actionError}</div>}

      {isLoading ? (
        <p role="status">Loading work items…</p>
      ) : issues.length === 0 ? (
        <p>
          {role === 'ADMIN'
            ? 'No issues are available.'
            : 'No issues are currently assigned to you.'}
        </p>
      ) : (
        <div className="stack">
          {issues.map((issue) => (
            <div key={issue.id} className="card stack">
              <div className="card-top">
                <div>
                  <span className="ref-code">{issue.ward}</span>{' '}
                  <Link to={`/issues/${issue.id}`}>
                    <strong>{issue.title}</strong>
                  </Link>
                </div>
                <span className={`badge status-${issue.status.toLowerCase()}`}>{issue.status}</span>
              </div>

              <p className="muted">
                Location: <strong>{issue.locationText}</strong> | Severity:{' '}
                <strong>{issue.severity}</strong>
              </p>

              {issue.status !== 'RESOLVED' && issue.status !== 'REJECTED' ? (
                <div className="workbench-actions">
                  <input
                    placeholder="Enter technician repair or inspection note..."
                    value={notes[issue.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [issue.id]: e.target.value }))}
                  />
                  {issue.status !== 'IN_PROGRESS' && (
                    <button
                      className="btn btn-outline"
                      onClick={() => handleTransition(issue.id, 'IN_PROGRESS')}
                      disabled={updatingIssueId === issue.id}
                    >
                      Start Repair (IN_PROGRESS)
                    </button>
                  )}
                  <button
                    className="btn btn-primary"
                    onClick={() => handleTransition(issue.id, 'RESOLVED')}
                    disabled={updatingIssueId === issue.id}
                  >
                    <CheckCircle size={16} /> Mark Resolved
                  </button>
                </div>
              ) : (
                <div className="alert-success">Repair completed and logged in audit history.</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}