
import './AdminDashboardPage.css';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { apiService } from '../api/client';
import type {
  CreateTechnicianPayload,
  IssueReport,
  IssueStatus,
  TechnicianSummary,
} from '../types';

type SlaKind =
  | 'overdue'
  | 'due-soon'
  | 'on-track'
  | 'closed'
  | 'unknown';

function getSlaInfo(issue: IssueReport): {
  kind: SlaKind;
  label: string;
  detail: string;
} {
  if (issue.status === 'RESOLVED' || issue.status === 'REJECTED') {
    return {
      kind: 'closed',
      label: 'Closed',
      detail: 'No active SLA',
    };
  }

  const deadline = new Date(issue.slaDeadline).getTime();

  if (!Number.isFinite(deadline)) {
    return {
      kind: 'unknown',
      label: 'Unknown',
      detail: 'SLA deadline unavailable',
    };
  }

  const remaining = deadline - Date.now();
  const hours = Math.floor(Math.abs(remaining) / 3600000);
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;

  const duration =
    days > 0
      ? `${days}d ${remainingHours}h`
      : hours > 0
        ? `${hours}h`
        : 'less than 1h';

  if (remaining < 0) {
    return {
      kind: 'overdue',
      label: 'Overdue',
      detail: `Overdue by ${duration}`,
    };
  }

  if (remaining <= 86400000) {
    return {
      kind: 'due-soon',
      label: 'Due soon',
      detail: `Due in ${duration}`,
    };
  }

  return {
    kind: 'on-track',
    label: 'On track',
    detail: `Due in ${duration}`,
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (
      error as { response?: { data?: { message?: string } } }
    ).response;

    if (typeof response?.data?.message === 'string') {
      return response.data.message;
    }
  }

  return error instanceof Error ? error.message : fallback;
}

type DispatchDraft = {
  technicianId: string;
  date: string;
  startTime: string;
  endTime: string;
};

const emptyTechnicianForm: CreateTechnicianPayload = {
  name: '',
  email: '',
  password: '',
  ward: '',
};

function getDefaultDispatchDate(): string {
  const date = new Date();
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );
  return localDate.toISOString().slice(0, 10);
}

export function AdminDashboardPage() {
  const [issues, setIssues] = useState<IssueReport[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingTechnician, setIsCreatingTechnician] = useState(false);
  const [loadingError, setLoadingError] = useState('');
  const [technicianError, setTechnicianError] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [technicianForm, setTechnicianForm] =
    useState<CreateTechnicianPayload>(emptyTechnicianForm);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] =
    useState<IssueStatus | 'ALL'>('ALL');
  const [wardFilter, setWardFilter] = useState('ALL');

  const [statusDrafts, setStatusDrafts] =
    useState<Record<string, IssueStatus>>({});
  const [dispatchDrafts, setDispatchDrafts] =
    useState<Record<string, DispatchDraft>>({});
  const [savingIssueId, setSavingIssueId] = useState('');

  useEffect(() => {
    let active = true;

    apiService
      .getIssues()
      .then((result) => {
        if (active) {
          setIssues(result);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadingError(
            getErrorMessage(error, 'Could not load reported issues.'),
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiService
      .getTechnicians()
      .then((result) => {
        if (active) setTechnicians(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setTechnicianError(
            getErrorMessage(error, 'Could not load technicians.'),
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const wards = useMemo(
    () => [...new Set(issues.map((issue) => issue.ward))].sort(),
    [issues],
  );

  const filteredIssues = useMemo(() => {
    const query = search.trim().toLowerCase();

    return issues.filter((issue) => {
      const matchesSearch =
        !query ||
        issue.id.toLowerCase().includes(query) ||
        issue.title.toLowerCase().includes(query) ||
        issue.locationText.toLowerCase().includes(query) ||
        issue.ward.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'ALL' || issue.status === statusFilter;

      const matchesWard =
        wardFilter === 'ALL' || issue.ward === wardFilter;

      return matchesSearch && matchesStatus && matchesWard;
    });
  }, [issues, search, statusFilter, wardFilter]);

  const overdueIssues = issues.filter(
    (issue) => getSlaInfo(issue).kind === 'overdue',
  );

  const dueSoonIssues = issues.filter(
    (issue) => getSlaInfo(issue).kind === 'due-soon',
  );

  const openCount = issues.filter(
    (issue) => issue.status === 'OPEN',
  ).length;

  const inProgressCount = issues.filter(
    (issue) => issue.status === 'IN_PROGRESS',
  ).length;

  const resolvedCount = issues.filter(
    (issue) => issue.status === 'RESOLVED',
  ).length;

  const refreshIssues = async () => {
    setIsLoading(true);
    setLoadingError('');

    try {
      setIssues(await apiService.getIssues());
    } catch (error) {
      setLoadingError(
        getErrorMessage(error, 'Could not refresh reported issues.'),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusUpdate = async (issue: IssueReport) => {
    const status = statusDrafts[issue.id] ?? issue.status;

    setActionError('');
    setActionMessage('');
    setSavingIssueId(issue.id);

    try {
      const data = await apiService.updateIssueStatus(issue.id, {
        status,
        note: 'Status updated by an administrator.',
      });

      setIssues((previous) =>
        previous.map((item) =>
          item.id === issue.id ? { ...item, ...data } : item,
        ),
      );

      setActionMessage(`Status updated for ${issue.title}.`);

      setStatusDrafts((previous) => {
        const updated = { ...previous };
        delete updated[issue.id];
        return updated;
      });
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not update the issue status.'),
      );
    } finally {
      setSavingIssueId('');
    }
  };

  const handleCreateTechnician = async (event: FormEvent) => {
    event.preventDefault();
    setTechnicianError('');
    setActionError('');
    setActionMessage('');
    setIsCreatingTechnician(true);

    try {
      const technician = await apiService.createTechnician({
        ...technicianForm,
        name: technicianForm.name.trim(),
        email: technicianForm.email.trim(),
        ward: technicianForm.ward.trim(),
      });
      setTechnicians((previous) =>
        [...previous, technician].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setTechnicianForm(emptyTechnicianForm);
      setActionMessage(
        `Created technician ${technician.name} (${technician.technicianId}).`,
      );
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not create the technician account.'),
      );
    } finally {
      setIsCreatingTechnician(false);
    }
  };

  const getDispatchDraft = (issue: IssueReport): DispatchDraft =>
    dispatchDrafts[issue.id] ?? {
      technicianId: issue.assignedTech?.technicianId ?? '',
      date: getDefaultDispatchDate(),
      startTime: '09:00',
      endTime: '11:00',
    };

  const handleTechnicianAssignment = async (issue: IssueReport) => {
    const dispatch = getDispatchDraft(issue);

    if (!dispatch.technicianId) {
      setActionError('Select a technician first.');
      return;
    }

    setActionError('');
    setActionMessage('');
    setSavingIssueId(issue.id);

    try {
      const data = await apiService.assignTechnician(issue.id, dispatch);

      setIssues((previous) =>
        previous.map((item) =>
          item.id === issue.id ? { ...item, ...data } : item,
        ),
      );

      const technician = technicians.find(
        (item) => item.technicianId === dispatch.technicianId,
      );
      setActionMessage(
        `Assigned ${technician?.name ?? dispatch.technicianId} to ${issue.title}.`,
      );
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not assign the technician.'),
      );
    } finally {
      setSavingIssueId('');
    }
  };

  return (
    <main className="container page">
      <header className="page-header">
        <div>
          <span className="small-label">Administration</span>
          <h1>Issue Triage &amp; Dispatch</h1>
          <p className="muted">
            Review community reports, prioritise urgent issues and monitor
            service-level deadlines.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={refreshIssues}
          disabled={isLoading}
        >
          <RefreshCw size={16} />
          Refresh issues
        </button>
      </header>

      {loadingError && (
        <div className="alert-error" role="alert">
          {loadingError}
        </div>
      )}

      {actionError && (
        <div className="alert-error" role="alert">
          {actionError}
        </div>
      )}

      {actionMessage && (
        <div className="alert-success" role="status">
          <ShieldCheck size={17} />
          {actionMessage}
        </div>
      )}

      <section className="admin-stat-grid" aria-label="Issue summary">
        <article className="card admin-stat">
          <ClipboardList size={22} />
          <span>Total reports</span>
          <strong>{issues.length}</strong>
        </article>

        <article className="card admin-stat">
          <AlertTriangle size={22} />
          <span>Open for triage</span>
          <strong>{openCount}</strong>
        </article>

        <article className="card admin-stat">
          <Wrench size={22} />
          <span>In progress</span>
          <strong>{inProgressCount}</strong>
        </article>

        <article className="card admin-stat">
          <ShieldCheck size={22} />
          <span>Resolved</span>
          <strong>{resolvedCount}</strong>
        </article>
      </section>

      <section className="card stack">
        <div>
          <h2>Create a technician account</h2>
          <p className="muted">
            Technician accounts created here receive a generated ID and can be
            selected for dispatch.
          </p>
        </div>

        {technicianError && (
          <div className="alert-error" role="alert">
            {technicianError}
          </div>
        )}

        <form className="stack" onSubmit={handleCreateTechnician}>
          <div className="grid-2">
            <label className="field">
              <span>Name</span>
              <input
                autoComplete="name"
                required
                value={technicianForm.name}
                onChange={(event) =>
                  setTechnicianForm((previous) => ({
                    ...previous,
                    name: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={technicianForm.email}
                onChange={(event) =>
                  setTechnicianForm((previous) => ({
                    ...previous,
                    email: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Ward</span>
              <input
                required
                value={technicianForm.ward}
                onChange={(event) =>
                  setTechnicianForm((previous) => ({
                    ...previous,
                    ward: event.target.value,
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Temporary password (minimum 6 characters)</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={technicianForm.password}
                onChange={(event) =>
                  setTechnicianForm((previous) => ({
                    ...previous,
                    password: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isCreatingTechnician}
          >
            <Plus size={16} />
            {isCreatingTechnician ? 'Creating…' : 'Create technician'}
          </button>
        </form>

        <p className="small-label">
          {technicians.length} technician account
          {technicians.length === 1 ? '' : 's'} available for assignment.
        </p>
      </section>

      <section className="card admin-sla-panel">
        <div className="page-header">
          <div>
            <h2>
              <AlertTriangle size={19} />
              SLA escalation alerts
            </h2>
            <p className="muted">
              Alerts are calculated from each issue's stored SLA deadline.
            </p>
          </div>

          <span className="badge">
            {overdueIssues.length + dueSoonIssues.length} active alerts
          </span>
        </div>

        {overdueIssues.length === 0 && dueSoonIssues.length === 0 ? (
          <p className="muted">
            No overdue or approaching SLA deadlines.
          </p>
        ) : (
          <div className="admin-alert-list">
            {overdueIssues.slice(0, 5).map((issue) => (
              <div className="admin-sla-alert overdue" key={issue.id}>
                <AlertTriangle size={17} />
                <div>
                  <strong>{issue.title}</strong>
                  <span>
                    {issue.ward} · {getSlaInfo(issue).detail}
                  </span>
                </div>
                <span className="badge priority-critical">Overdue</span>
              </div>
            ))}

            {dueSoonIssues.slice(0, 5).map((issue) => (
              <div className="admin-sla-alert due-soon" key={issue.id}>
                <Clock3 size={17} />
                <div>
                  <strong>{issue.title}</strong>
                  <span>
                    {issue.ward} · {getSlaInfo(issue).detail}
                  </span>
                </div>
                <span className="badge">Due soon</span>
              </div>
            ))}
          </div>
        )}

        <p className="small-label">
          These are dashboard alerts, not external notifications. The deadline
          calculation uses the SLA value stored with each report.
        </p>
      </section>

      <section className="admin-triage-section">
        <div className="page-header">
          <div>
            <h2>Community issue queue</h2>
            <p className="muted">
              Search, filter, review and update reported issues.
            </p>
          </div>

          <span className="small-label">
            {filteredIssues.length} of {issues.length} reports
          </span>
        </div>

        <div className="filters-bar card">
          <div className="search-box">
            <Search size={17} />
            <input
              aria-label="Search issues"
              placeholder="Search title, ID, ward or location..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as IssueStatus | 'ALL')
            }
          >
            <option value="ALL">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            aria-label="Filter by ward"
            value={wardFilter}
            onChange={(event) => setWardFilter(event.target.value)}
          >
            <option value="ALL">All wards</option>
            {wards.map((ward) => (
              <option key={ward} value={ward}>
                {ward}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <p role="status">Loading issue reports…</p>
        ) : filteredIssues.length === 0 ? (
          <div className="card">
            <p>No issues match the selected filters.</p>
          </div>
        ) : (
          <div className="issue-grid">
            {filteredIssues.map((issue) => {
              const sla = getSlaInfo(issue);
              const dispatch = getDispatchDraft(issue);

              return (
                <article className="card admin-issue-card" key={issue.id}>
                  <div className="card-top">
                    <span className="ref-code">
                      {issue.id.slice(0, 12)}
                    </span>

                    <span
                      className={`badge status-${issue.status.toLowerCase()}`}
                    >
                      {issue.status.replace('_', ' ')}
                    </span>
                  </div>

                  <h3>{issue.title}</h3>
                  <p className="muted">{issue.description}</p>

                  <div className="admin-issue-meta">
                    <span>{issue.category.replace('_', ' ')}</span>
                    <span>{issue.ward}</span>
                    <span>{issue.locationText}</span>
                  </div>

                  <div className="card-meta">
                    <span
                      className={`priority-${issue.severity.toLowerCase()}`}
                    >
                      {issue.severity}
                    </span>

                    <span className={`admin-sla-label ${sla.kind}`}>
                      <Clock3 size={14} />
                      {sla.label}: {sla.detail}
                    </span>
                  </div>

                  <div className="admin-control-group">
                    <label className="field">
                      <span>Update issue status</span>

                      <select
                        value={statusDrafts[issue.id] ?? issue.status}
                        onChange={(event) =>
                          setStatusDrafts((previous) => ({
                            ...previous,
                            [issue.id]: event.target.value as IssueStatus,
                          }))
                        }
                      >
                        <option value="OPEN">Open</option>
                        <option value="ASSIGNED">Assigned</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="RESOLVED">Resolved</option>
                        <option value="REJECTED">Rejected</option>
                      </select>
                    </label>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={savingIssueId === issue.id}
                      onClick={() => handleStatusUpdate(issue)}
                    >
                      {savingIssueId === issue.id
                        ? 'Saving…'
                        : 'Save status'}
                    </button>
                  </div>

                  <div className="admin-control-group">
                    <label className="field">
                      <span>
                        <Users size={15} />
                        Assign technician
                      </span>

                      <select
                        required
                        value={dispatch.technicianId}
                        onChange={(event) =>
                          setDispatchDrafts((previous) => ({
                            ...previous,
                            [issue.id]: {
                              ...dispatch,
                              technicianId: event.target.value,
                            },
                          }))
                        }
                      >
                        <option value="">Select a technician</option>
                        {technicians.map((technician) => (
                          <option
                            key={technician.id}
                            value={technician.technicianId}
                          >
                            {technician.name} · {technician.technicianId}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Dispatch date</span>
                      <input
                        type="date"
                        required
                        value={dispatch.date}
                        onChange={(event) =>
                          setDispatchDrafts((previous) => ({
                            ...previous,
                            [issue.id]: {
                              ...dispatch,
                              date: event.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span>Start time</span>
                      <input
                        type="time"
                        required
                        value={dispatch.startTime}
                        onChange={(event) =>
                          setDispatchDrafts((previous) => ({
                            ...previous,
                            [issue.id]: {
                              ...dispatch,
                              startTime: event.target.value,
                            },
                          }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span>End time</span>
                      <input
                        type="time"
                        required
                        value={dispatch.endTime}
                        onChange={(event) =>
                          setDispatchDrafts((previous) => ({
                            ...previous,
                            [issue.id]: {
                              ...dispatch,
                              endTime: event.target.value,
                            },
                          }))
                        }
                      />
                    </label>

                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={
                        savingIssueId === issue.id || technicians.length === 0
                      }
                      onClick={() => handleTechnicianAssignment(issue)}
                    >
                      {savingIssueId === issue.id ? 'Saving…' : 'Assign'}
                    </button>
                  </div>

                  {issue.assignedTechId && (
                    <p className="small-label">
                      Currently assigned:{' '}
                      {issue.assignedTech?.name ?? issue.assignedTechId}
                      {issue.assignedTech?.technicianId
                        ? ` (${issue.assignedTech.technicianId})`
                        : ''}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer className="small-label admin-dashboard-note">
        <Users size={15} />
        Assignments create a dispatch slot and an audit log entry.
      </footer>
    </main>
  );
}