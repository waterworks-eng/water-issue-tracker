import axios from 'axios';
import type {
  AssignTechnicianPayload,
  AuthResponse,
  CreateTechnicianPayload,
  CreateIssuePayload,
  CreateRatingPayload,
  IssueFilters,
  IssueReport,
  RepairLog,
  RepairRating,
  TechnicianSummary,
  UpdateIssueStatusPayload,
  User,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000';
const USE_MOCK =
  (import.meta.env.VITE_USE_MOCKS ?? import.meta.env.VITE_USE_MOCK) === 'true';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const MOCK_USERS: Record<string, User> = {
  'citizen1@majiwatch.org': {
    id: 'user-citizen-1',
    email: 'citizen1@majiwatch.org',
    name: 'Amina Kamau',
    role: 'CITIZEN',
    ward: 'Ward 1 - Central',
  },
  'tech1@majiwatch.org': {
    id: 'user-tech-1',
    technicianId: 'TECH-0001',
    email: 'tech1@majiwatch.org',
    name: 'Brian Ochieng',
    role: 'TECHNICIAN',
    ward: 'Ward 1 - Central',
  },
  'admin@majiwatch.org': {
    id: 'user-admin-1',
    email: 'admin@majiwatch.org',
    name: 'Grace Wanjiku',
    role: 'ADMIN',
    ward: 'Ward 1 - Central',
  },
};

const now = new Date().toISOString();
const plus24h = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
const plus48h = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

let MOCK_ISSUES: IssueReport[] = [
  {
    id: 'issue-1',
    title: 'Burst main pipe along Market Street',
    description:
      'High-pressure water leak flooding the roadside near the bus stop and affecting nearby homes.',
    category: 'BURST_PIPE',
    severity: 'CRITICAL',
    status: 'IN_PROGRESS',
    locationText: 'Market Street near Central Bus Stop',
    ward: 'Ward 1 - Central',
    upvoteCount: 18,
    slaDeadline: plus24h,
    resolvedAt: null,
    createdAt: now,
    updatedAt: now,
    reporterId: 'user-citizen-1',
    reporter: {
      id: 'user-citizen-1',
      name: 'Amina Kamau',
      ward: 'Ward 1 - Central',
    },
    assignedTechId: 'user-tech-1',
    assignedTech: {
      id: 'user-tech-1',
      technicianId: 'TECH-0001',
      name: 'Brian Ochieng',
      ward: 'Ward 1 - Central',
    },
    repairLogs: [
      {
        id: 'log-1',
        statusAfter: 'ASSIGNED',
        note: 'Assigned to field technician for main valve isolation.',
        createdAt: now,
        issueId: 'issue-1',
        authorId: 'user-admin-1',
        author: {
          id: 'user-admin-1',
          name: 'Grace Wanjiku',
          role: 'ADMIN',
          ward: 'Ward 1 - Central',
        },
      },
      {
        id: 'log-2',
        statusAfter: 'IN_PROGRESS',
        note: 'On site excavating and preparing replacement pipe section.',
        createdAt: now,
        issueId: 'issue-1',
        authorId: 'user-tech-1',
        author: {
          id: 'user-tech-1',
          name: 'Brian Ochieng',
          role: 'TECHNICIAN',
          ward: 'Ward 1 - Central',
        },
      },
    ],
    dispatchSlots: [
      {
        id: 'slot-1',
        date: now.slice(0, 10),
        startTime: '09:00',
        endTime: '12:00',
        createdAt: now,
        technicianId: 'user-tech-1',
        issueId: 'issue-1',
        technician: {
          id: 'user-tech-1',
          name: 'Brian Ochieng',
          ward: 'Ward 1 - Central',
        },
      },
    ],
    ratings: [],
    hasUpvoted: false,
  },
  {
    id: 'issue-2',
    title: 'Blocked drainage channel after heavy rain',
    description:
      'Silt and debris blocking the storm drain across the junction, causing stagnant pooling.',
    category: 'BLOCKED_DRAINAGE',
    severity: 'HIGH',
    status: 'OPEN',
    locationText: 'River Road & 4th Avenue Junction',
    ward: 'Ward 2 - East',
    upvoteCount: 9,
    slaDeadline: plus48h,
    resolvedAt: null,
    createdAt: now,
    updatedAt: now,
    reporterId: 'user-citizen-1',
    reporter: {
      id: 'user-citizen-1',
      name: 'Amina Kamau',
      ward: 'Ward 1 - Central',
    },
    assignedTechId: null,
    assignedTech: null,
    repairLogs: [
      {
        id: 'log-3',
        statusAfter: 'OPEN',
        note: 'Issue logged by resident and queued for triage.',
        createdAt: now,
        issueId: 'issue-2',
        authorId: 'user-citizen-1',
        author: {
          id: 'user-citizen-1',
          name: 'Amina Kamau',
          role: 'CITIZEN',
          ward: 'Ward 1 - Central',
        },
      },
    ],
    dispatchSlots: [],
    ratings: [],
    hasUpvoted: false,
  },
];

const upvotedByUser = new Set<string>();

function getCurrentMockUser(): User {
  const stored = localStorage.getItem('auth_user');
  if (stored) {
    try {
      return JSON.parse(stored) as User;
    } catch {
      // Fall back to default citizen mock user
    }
  }
  return MOCK_USERS['citizen1@majiwatch.org'];
}

function defaultSlaForSeverity(severity: CreateIssuePayload['severity']): string {
  const hoursBySeverity: Record<CreateIssuePayload['severity'], number> = {
    CRITICAL: 12,
    HIGH: 24,
    MEDIUM: 48,
    LOW: 72,
  };
  return new Date(
    Date.now() + hoursBySeverity[severity] * 60 * 60 * 1000
  ).toISOString();
}

export const apiService = {
  async login(email: string, password: string): Promise<AuthResponse> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const user = MOCK_USERS[email.trim().toLowerCase()];
      if (!user) throw new Error('Unknown demo account. Use one of the listed demo logins.');
      if (password !== 'Password123!') throw new Error('Invalid demo password.');
      const response: AuthResponse = {
        accessToken: `mock-jwt-${btoa(`${email}:${password.length}`)}`,
        user,
      };
      localStorage.setItem('auth_token', response.accessToken);
      localStorage.setItem('auth_user', JSON.stringify(response.user));
      return response;
    }

    const { data } = await apiClient.post<AuthResponse>('/auth/login', {
      email,
      password,
    });
    return data;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    ward: string;
  }): Promise<AuthResponse> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const user: User = {
        id: `user-${Date.now()}`,
        email: payload.email,
        name: payload.name,
        role: 'CITIZEN',
        ward: payload.ward,
      };
      const response: AuthResponse = {
        accessToken: `mock-jwt-${Date.now()}`,
        user,
      };
      localStorage.setItem('auth_token', response.accessToken);
      localStorage.setItem('auth_user', JSON.stringify(response.user));
      return response;
    }

    const { data } = await apiClient.post<AuthResponse>(
      '/auth/register',
      payload
    );
    return data;
  },

  async getTechnicians(): Promise<TechnicianSummary[]> {
    if (USE_MOCK) {
      return Object.values(MOCK_USERS)
        .filter(
          (user): user is User & { technicianId: string; role: 'TECHNICIAN' } =>
            user.role === 'TECHNICIAN' && Boolean(user.technicianId),
        )
        .map((user) => ({
          id: user.id,
          technicianId: user.technicianId,
          email: user.email,
          name: user.name,
          role: 'TECHNICIAN',
          ward: user.ward,
          createdAt: user.createdAt,
        }));
    }

    const { data } =
      await apiClient.get<TechnicianSummary[]>('/auth/technicians');
    return data;
  },

  async createTechnician(
    payload: CreateTechnicianPayload,
  ): Promise<TechnicianSummary> {
    if (USE_MOCK) {
      const email = payload.email.trim().toLowerCase();
      if (MOCK_USERS[email]) {
        throw new Error('Email is already registered');
      }

      const technicianCount = Object.values(MOCK_USERS).filter(
        (user) => user.role === 'TECHNICIAN',
      ).length;
      const technician: TechnicianSummary = {
        id: `user-tech-${Date.now()}`,
        technicianId: `TECH-${String(technicianCount + 1).padStart(4, '0')}`,
        email,
        name: payload.name,
        role: 'TECHNICIAN',
        ward: payload.ward,
      };
      MOCK_USERS[email] = technician;
      return technician;
    }

    const { data } = await apiClient.post<TechnicianSummary>(
      '/auth/technicians',
      payload,
    );
    return data;
  },

  async getIssues(filters?: IssueFilters): Promise<IssueReport[]> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const currentUser = getCurrentMockUser();

      return MOCK_ISSUES.filter((issue) => {
        if (filters?.ward && filters.ward !== 'ALL' && issue.ward !== filters.ward) {
          return false;
        }
        if (
          filters?.category &&
          filters.category !== 'ALL' &&
          issue.category !== filters.category
        ) {
          return false;
        }
        if (
          filters?.status &&
          filters.status !== 'ALL' &&
          issue.status !== filters.status
        ) {
          return false;
        }
        if (filters?.search && filters.search.trim() !== '') {
          const query = filters.search.toLowerCase();
          const matchesTitle = issue.title.toLowerCase().includes(query);
          const matchesDesc = issue.description.toLowerCase().includes(query);
          const matchesLoc = issue.locationText.toLowerCase().includes(query);
          const matchesWard = issue.ward.toLowerCase().includes(query);
          if (!matchesTitle && !matchesDesc && !matchesLoc && !matchesWard) {
            return false;
          }
        }
        return true;
      }).map((issue) => ({
        ...issue,
        hasUpvoted: upvotedByUser.has(`${currentUser.id}:${issue.id}`),
      }));
    }

    const params: Record<string, string> = {};
    if (filters?.ward && filters.ward !== 'ALL') params.ward = filters.ward;
    if (filters?.category && filters.category !== 'ALL') {
      params.category = filters.category;
    }
    if (filters?.status && filters.status !== 'ALL') {
      params.status = filters.status;
    }
    if (filters?.search && filters.search.trim() !== '') {
      params.search = filters.search.trim();
    }

    const { data } = await apiClient.get<IssueReport[]>('/issues', { params });
    return data;
  },

  async getIssueById(id: string): Promise<IssueReport> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const currentUser = getCurrentMockUser();
      const found = MOCK_ISSUES.find((item) => item.id === id);
      if (!found) {
        throw new Error(`IssueReport with id "${id}" not found`);
      }
      return {
        ...found,
        hasUpvoted: upvotedByUser.has(`${currentUser.id}:${found.id}`),
      };
    }

    const { data } = await apiClient.get<IssueReport>(`/issues/${id}`);
    return data;
  },

  async createIssue(payload: CreateIssuePayload): Promise<IssueReport> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const currentUser = getCurrentMockUser();
      const timestamp = new Date().toISOString();
      const newIssue: IssueReport = {
        id: `issue-${Date.now()}`,
        title: payload.title,
        description: payload.description,
        category: payload.category,
        severity: payload.severity,
        status: 'OPEN',
        locationText: payload.locationText,
        ward: payload.ward,
        upvoteCount: 0,
        slaDeadline: defaultSlaForSeverity(payload.severity),
        resolvedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        reporterId: currentUser.id,
        reporter: {
          id: currentUser.id,
          name: currentUser.name,
          ward: currentUser.ward,
        },
        assignedTechId: null,
        assignedTech: null,
        repairLogs: [
          {
            id: `log-${Date.now()}`,
            statusAfter: 'OPEN',
            note: 'Report submitted by citizen.',
            createdAt: timestamp,
            issueId: `issue-${Date.now()}`,
            authorId: currentUser.id,
            author: {
              id: currentUser.id,
              name: currentUser.name,
              role: currentUser.role,
              ward: currentUser.ward,
            },
          },
        ],
        dispatchSlots: [],
        ratings: [],
        hasUpvoted: false,
      };
      newIssue.repairLogs = newIssue.repairLogs?.map((log) => ({
        ...log,
        issueId: newIssue.id,
      }));
      MOCK_ISSUES = [newIssue, ...MOCK_ISSUES];
      return newIssue;
    }

    const { data } = await apiClient.post<IssueReport>('/issues', payload);
    return data;
  },

  async upvoteIssue(id: string): Promise<IssueReport> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      const currentUser = getCurrentMockUser();
      const key = `${currentUser.id}:${id}`;
      const alreadyUpvoted = upvotedByUser.has(key);

      MOCK_ISSUES = MOCK_ISSUES.map((issue) => {
        if (issue.id !== id) return issue;
        const delta = alreadyUpvoted ? -1 : 1;
        if (alreadyUpvoted) {
          upvotedByUser.delete(key);
        } else {
          upvotedByUser.add(key);
        }
        return {
          ...issue,
          upvoteCount: Math.max(0, issue.upvoteCount + delta),
          hasUpvoted: !alreadyUpvoted,
          updatedAt: new Date().toISOString(),
        };
      });

      const updated = MOCK_ISSUES.find((item) => item.id === id);
      if (!updated) {
        throw new Error(`IssueReport with id "${id}" not found`);
      }
      return updated;
    }

    const { data } = await apiClient.post<IssueReport>(`/issues/${id}/upvote`);
    return data;
  },

  async assignTechnician(
    id: string,
    payload: AssignTechnicianPayload
  ): Promise<IssueReport> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const adminUser = getCurrentMockUser();
      const technician = Object.values(MOCK_USERS).find(
        (user) =>
          user.role === 'TECHNICIAN' &&
          (user.id === payload.technicianId ||
            user.technicianId === payload.technicianId),
      );
      if (!technician) {
        throw new Error('Technician not found');
      }
      const timestamp = new Date().toISOString();

      MOCK_ISSUES = MOCK_ISSUES.map((issue) => {
        if (issue.id !== id) return issue;
        const newLog: RepairLog = {
          id: `log-${Date.now()}`,
          statusAfter: 'ASSIGNED',
          note: `Scheduled dispatch on ${payload.date} (${payload.startTime}-${payload.endTime}) for technician ${payload.technicianId}.`,
          createdAt: timestamp,
          issueId: issue.id,
          authorId: adminUser.id,
          author: {
            id: adminUser.id,
            name: adminUser.name,
            role: adminUser.role,
            ward: adminUser.ward,
          },
        };
        return {
          ...issue,
          status: 'ASSIGNED',
          assignedTechId: technician.id,
          assignedTech: {
            id: technician.id,
            technicianId: technician.technicianId,
            name: technician.name,
            ward: technician.ward,
          },
          dispatchSlots: [
            ...(issue.dispatchSlots || []),
            {
              id: `slot-${Date.now()}`,
              date: payload.date,
              startTime: payload.startTime,
              endTime: payload.endTime,
              createdAt: timestamp,
              technicianId: technician.id,
              issueId: issue.id,
            },
          ],
          repairLogs: [...(issue.repairLogs || []), newLog],
          updatedAt: timestamp,
        };
      });

      const updated = MOCK_ISSUES.find((item) => item.id === id);
      if (!updated) {
        throw new Error(`IssueReport with id "${id}" not found`);
      }
      return updated;
    }

    const { data } = await apiClient.patch<IssueReport>(
      `/issues/${id}/assign`,
      payload
    );
    return data;
  },

  async updateIssueStatus(
    id: string,
    payload: UpdateIssueStatusPayload
  ): Promise<IssueReport> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const actor = getCurrentMockUser();
      const timestamp = new Date().toISOString();

      MOCK_ISSUES = MOCK_ISSUES.map((issue) => {
        if (issue.id !== id) return issue;
        const newLog: RepairLog = {
          id: `log-${Date.now()}`,
          statusAfter: payload.status,
          note: payload.note,
          createdAt: timestamp,
          issueId: issue.id,
          authorId: actor.id,
          author: {
            id: actor.id,
            name: actor.name,
            role: actor.role,
            ward: actor.ward,
          },
        };
        return {
          ...issue,
          status: payload.status,
          resolvedAt:
            payload.status === 'RESOLVED' ? timestamp : issue.resolvedAt ?? null,
          repairLogs: [...(issue.repairLogs || []), newLog],
          updatedAt: timestamp,
        };
      });

      const updated = MOCK_ISSUES.find((item) => item.id === id);
      if (!updated) {
        throw new Error(`IssueReport with id "${id}" not found`);
      }
      return updated;
    }

    const { data } = await apiClient.patch<IssueReport>(
      `/issues/${id}/status`,
      payload
    );
    return data;
  },

  async rateIssue(
    id: string,
    payload: CreateRatingPayload
  ): Promise<IssueReport> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const currentUser = getCurrentMockUser();
      const timestamp = new Date().toISOString();

      MOCK_ISSUES = MOCK_ISSUES.map((issue) => {
        if (issue.id !== id) return issue;
        const ratingEntry: RepairRating = {
          id: `rating-${Date.now()}`,
          score: payload.score,
          comment: payload.comment ?? null,
          createdAt: timestamp,
          issueId: issue.id,
          userId: currentUser.id,
          user: {
            id: currentUser.id,
            name: currentUser.name,
            ward: currentUser.ward,
          },
        };
        const existingRatings = (issue.ratings || []).filter(
          (r) => r.userId !== currentUser.id
        );
        return {
          ...issue,
          ratings: [...existingRatings, ratingEntry],
          updatedAt: timestamp,
        };
      });

      const updated = MOCK_ISSUES.find((item) => item.id === id);
      if (!updated) {
        throw new Error(`IssueReport with id "${id}" not found`);
      }
      return updated;
    }

    const { data } = await apiClient.post<IssueReport>(
      `/issues/${id}/rate`,
      payload
    );
    return data;
  },
};