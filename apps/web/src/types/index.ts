export type Role = 'CITIZEN' | 'TECHNICIAN' | 'ADMIN';

export type IssueCategory =
  | 'BOREHOLE'
  | 'BURST_PIPE'
  | 'BLOCKED_DRAINAGE'
  | 'WATER_QUALITY'
  | 'VALVE_LEAK';

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IssueStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'REJECTED';

export interface User {
  id: string;
  technicianId?: string | null;
  email: string;
  name: string;
  role: Role;
  ward: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TechnicianSummary {
  id: string;
  technicianId: string;
  email: string;
  name: string;
  role: 'TECHNICIAN';
  ward: string;
  createdAt?: string;
}

export interface CreateTechnicianPayload {
  email: string;
  password: string;
  name: string;
  ward: string;
}

export interface RepairLog {
  id: string;
  statusAfter: IssueStatus;
  note: string;
  createdAt: string;
  issueId: string;
  authorId: string;
  author?: Pick<User, 'id' | 'name' | 'role' | 'ward'>;
}

export interface DispatchSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm (24h format)
  endTime: string; // HH:mm (24h format)
  createdAt: string;
  technicianId: string;
  issueId: string;
  technician?: Pick<User, 'id' | 'name' | 'ward'>;
}

export interface RepairRating {
  id: string;
  score: number; // 1 to 5
  comment?: string | null;
  createdAt: string;
  issueId: string;
  userId: string;
  user?: Pick<User, 'id' | 'name' | 'ward'>;
}

export interface IssueReport {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  severity: Severity;
  status: IssueStatus;
  locationText: string;
  ward: string;
  upvoteCount: number;
  slaDeadline: string;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  reporterId: string;
  reporter?: Pick<User, 'id' | 'name' | 'ward'>;
  assignedTechId?: string | null;
  assignedTech?: Pick<User, 'id' | 'name' | 'ward' | 'technicianId'> | null;
  repairLogs?: RepairLog[];
  dispatchSlots?: DispatchSlot[];
  ratings?: RepairRating[];
  hasUpvoted?: boolean;
}

export interface IssueFilters {
  ward?: string;
  category?: IssueCategory | 'ALL';
  status?: IssueStatus | 'ALL';
  search?: string;
}

export interface CreateIssuePayload {
  title: string;
  description: string;
  category: IssueCategory;
  severity: Severity;
  locationText: string;
  ward: string;
}

export interface AssignTechnicianPayload {
  technicianId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface UpdateIssueStatusPayload {
  status: IssueStatus;
  note: string;
}

export interface CreateRatingPayload {
  score: number; // 1 to 5
  comment?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}