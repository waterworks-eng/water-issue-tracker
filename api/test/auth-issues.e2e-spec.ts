import { INestApplication, ValidationPipe } from '@nestjs/common';
import { IssueStatus, Role } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

type Row = Record<string, unknown>;

const users: Row[] = [];
const issues: Row[] = [];
const upvotes = new Set<string>();
const dispatchSlots: Row[] = [];
const repairLogs: Row[] = [];
const ratings: Row[] = [];
const previousJwtSecret = process.env.JWT_SECRET;

function project(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.entries(select)
      .filter(([, included]) => included)
      .map(([key]) => [key, row[key]]),
  );
}

function clearState() {
  users.length = 0;
  issues.length = 0;
  upvotes.clear();
  dispatchSlots.length = 0;
  repairLogs.length = 0;
  ratings.length = 0;

  users.push(
    {
      id: 'admin-1',
      email: 'admin@example.com',
      name: 'Test Admin',
      passwordHash: 'not-used-by-token-tests',
      role: Role.ADMIN,
      ward: 'Central',
      technicianId: null,
    },
    {
      id: 'citizen-1',
      email: 'citizen@example.com',
      name: 'Test Citizen',
      passwordHash: 'not-used-by-token-tests',
      role: Role.CITIZEN,
      ward: 'Central',
      technicianId: null,
    },
    {
      id: 'tech-user-1',
      email: 'tech@example.com',
      name: 'Test Technician',
      passwordHash: 'not-used-by-token-tests',
      role: Role.TECHNICIAN,
      ward: 'Central',
      technicianId: 'TECH-0001',
    },
  );
  issues.push({
    id: 'issue-1',
    title: 'Water leak',
    description: 'A pipe is leaking.',
    category: 'BURST_PIPE',
    severity: 'HIGH',
    status: IssueStatus.OPEN,
    locationText: 'Central Road',
    ward: 'Central',
    upvoteCount: 0,
    reporterId: 'citizen-1',
    assignedTechId: 'tech-user-1',
    slaDeadline: new Date('2027-01-01T00:00:00.000Z'),
    resolvedAt: null,
  });
}

const prismaMock = {
  user: {
    findUnique: jest.fn(async (args: Row) => {
      const where = args.where as Row;
      return (
        users.find(
          (user) =>
            (where.email && user.email === where.email) ||
            (where.id && user.id === where.id),
        ) ?? null
      );
    }),
    findFirst: jest.fn(async (args: Row) => {
      const where = args.where as Row;
      const alternatives = where.OR as Row[];
      const match = users.find(
        (user) =>
          user.role === where.role &&
          alternatives.some(
            (alternative) =>
              (alternative.id && user.id === alternative.id) ||
              (alternative.technicianId &&
                user.technicianId === alternative.technicianId),
          ),
      );
      return match ? project(match, args.select as Record<string, boolean>) : null;
    }),
    findMany: jest.fn(async (args: Row) => {
      const where = args.where as Row;
      return users
        .filter((user) => user.role === where.role)
        .sort((a, b) => String(a.name).localeCompare(String(b.name)))
        .map((user) => project(user, args.select as Record<string, boolean>));
    }),
    create: jest.fn(async (args: Row) => {
      const data = args.data as Row;
      const role = (data.role as Role | undefined) ?? Role.CITIZEN;
      const user: Row = {
        ...data,
        id: `user-${users.length + 1}`,
        role,
        technicianId:
          role === Role.TECHNICIAN
            ? `TECH-${String(users.filter((item) => item.role === Role.TECHNICIAN).length + 1).padStart(4, '0')}`
            : null,
        createdAt: new Date(),
      };
      users.push(user);
      return project(user, args.select as Record<string, boolean>);
    }),
  },
  issueReport: {
    create: jest.fn(async (args: Row) => {
      const data = args.data as Row;
      const issue = {
        ...data,
        id: `issue-${issues.length + 1}`,
        upvoteCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        resolvedAt: null,
      };
      issues.push(issue);
      return issue;
    }),
    findMany: jest.fn(async () => issues),
    findUnique: jest.fn(async (args: Row) => {
      const where = args.where as Row;
      if (args.select) {
        const found = issues.find((issue) => issue.id === where.id);
        return found ? project(found, args.select as Record<string, boolean>) : null;
      }
      return issues.find((issue) => issue.id === where.id) ?? null;
    }),
    update: jest.fn(async (args: Row) => {
      const where = args.where as Row;
      const data = args.data as Row;
      const issue = issues.find((item) => item.id === where.id);
      if (!issue) throw new Error('Issue not found in test adapter');
      Object.entries(data).forEach(([key, value]) => {
        if (key === 'upvoteCount' && typeof value === 'object' && value) {
          const change = value as { increment?: number; decrement?: number };
          issue.upvoteCount =
            Number(issue.upvoteCount) +
            (change.increment ?? 0) -
            (change.decrement ?? 0);
        } else {
          issue[key] = value;
        }
      });
      issue.updatedAt = new Date();
      return issue;
    }),
    delete: jest.fn(async (args: Row) => {
      const index = issues.findIndex(
        (item) => item.id === (args.where as Row).id,
      );
      return index < 0 ? null : issues.splice(index, 1)[0];
    }),
  },
  issueUpvote: {
    findUnique: jest.fn(async (args: Row) => {
      const key = JSON.stringify((args.where as Row).userId_issueId);
      return upvotes.has(key) ? { id: key } : null;
    }),
    create: jest.fn(async (args: Row) => {
      const data = args.data as Row;
      upvotes.add(JSON.stringify({ userId: data.userId, issueId: data.issueId }));
      return data;
    }),
    delete: jest.fn(async (args: Row) => {
      upvotes.delete(JSON.stringify((args.where as Row).userId_issueId));
      return {};
    }),
  },
  dispatchSlot: {
    create: jest.fn(async (args: Row) => {
      const slot = { ...(args.data as Row), id: `slot-${dispatchSlots.length + 1}` };
      dispatchSlots.push(slot);
      return slot;
    }),
  },
  repairLog: {
    create: jest.fn(async (args: Row) => {
      const log = { ...(args.data as Row), id: `log-${repairLogs.length + 1}` };
      repairLogs.push(log);
      return log;
    }),
  },
  repairRating: {
    create: jest.fn(async (args: Row) => {
      const rating = { ...(args.data as Row), id: `rating-${ratings.length + 1}` };
      ratings.push(rating);
      return rating;
    }),
  },
  $transaction: jest.fn(),
};

prismaMock.$transaction.mockImplementation(
  (callback: (tx: typeof prismaMock) => Promise<unknown>) => callback(prismaMock),
);

describe('Authentication and issue workflows (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-only-jwt-secret-for-e2e';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    clearState();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
    if (previousJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousJwtSecret;
    }
  });

  async function authorization(role: Role, userId = `${role.toLowerCase()}-1`) {
    const token = await app
      .get(JwtService)
      .signAsync({ sub: userId, email: `${role.toLowerCase()}@example.com`, role });
    return { Authorization: `Bearer ${token}` };
  }

  it('registers a citizen, signs in, and protects the current-user endpoint', async () => {
    const registration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'New Citizen',
        email: 'new-citizen@example.com',
        password: 'secure-password',
        ward: 'Central',
      })
      .expect(201);

    expect(registration.body.user.role).toBe(Role.CITIZEN);
    expect(registration.body.user.passwordHash).toBeUndefined();

    const currentUser = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${registration.body.accessToken}`)
      .expect(200);
    expect(currentUser.body.userId).toBe(registration.body.user.id);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'new-citizen@example.com',
        password: 'secure-password',
      })
      .expect(201);
  });

  it('rejects invalid and duplicate registrations', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Invalid',
        email: 'not-an-email',
        password: 'short',
        ward: 'Central',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'New Citizen',
        email: 'citizen@example.com',
        password: 'secure-password',
        ward: 'Central',
      })
      .expect(409);
  });

  it('requires an admin to create or list technician accounts', async () => {
    await request(app.getHttpServer())
      .get('/auth/technicians')
      .expect(401);

    await request(app.getHttpServer())
      .get('/auth/technicians')
      .set(await authorization(Role.CITIZEN, 'citizen-1'))
      .expect(403);

    await request(app.getHttpServer())
      .post('/auth/technicians')
      .set(await authorization(Role.CITIZEN, 'citizen-1'))
      .send({
        name: 'Unauthorized Technician',
        email: 'unauthorized-tech@example.com',
        password: 'secure-password',
        ward: 'Central',
      })
      .expect(403);

    const headers = await authorization(Role.ADMIN, 'admin-1');
    const created = await request(app.getHttpServer())
      .post('/auth/technicians')
      .set(headers)
      .send({
        name: 'New Technician',
        email: 'new-tech@example.com',
        password: 'secure-password',
        ward: 'Central',
      })
      .expect(201);

    expect(created.body.role).toBe(Role.TECHNICIAN);
    expect(created.body.technicianId).toBe('TECH-0002');

    const list = await request(app.getHttpServer())
      .get('/auth/technicians')
      .set(headers)
      .expect(200);
    expect(list.body).toHaveLength(2);
    expect(list.body[1].passwordHash).toBeUndefined();
  });

  it('requires authentication and toggles an issue upvote in persisted data', async () => {
    await request(app.getHttpServer()).get('/issues').expect(401);
    await request(app.getHttpServer())
      .post('/issues/issue-1/upvote')
      .expect(401);
    await request(app.getHttpServer())
      .patch('/issues/issue-1')
      .set(await authorization(Role.CITIZEN, 'citizen-1'))
      .send({ title: 'Unauthorized change' })
      .expect(403);
    const headers = await authorization(Role.CITIZEN, 'citizen-1');

    const first = await request(app.getHttpServer())
      .post('/issues/issue-1/upvote')
      .set(headers)
      .expect(201);
    expect(first.body.upvoteCount).toBe(1);
    expect(first.body.hasUpvoted).toBe(true);

    const second = await request(app.getHttpServer())
      .post('/issues/issue-1/upvote')
      .set(headers)
      .expect(201);
    expect(second.body.upvoteCount).toBe(0);
    expect(second.body.hasUpvoted).toBe(false);
  });

  it('assigns a technician with a dispatch slot and audit record as an admin', async () => {
    await request(app.getHttpServer())
      .patch('/issues/issue-1/assign')
      .set(await authorization(Role.CITIZEN, 'citizen-1'))
      .send({
        technicianId: 'TECH-0001',
        date: '2026-12-15',
        startTime: '09:00',
        endTime: '11:00',
      })
      .expect(403);

    const headers = await authorization(Role.ADMIN, 'admin-1');
    const response = await request(app.getHttpServer())
      .patch('/issues/issue-1/assign')
      .set(headers)
      .send({
        technicianId: 'TECH-0001',
        date: '2026-12-15',
        startTime: '09:00',
        endTime: '11:00',
      })
      .expect(200);

    expect(response.body.status).toBe(IssueStatus.ASSIGNED);
    expect(response.body.assignedTechId).toBe('tech-user-1');
    expect(dispatchSlots).toHaveLength(1);
    expect(repairLogs).toHaveLength(1);

    await request(app.getHttpServer())
      .patch('/issues/issue-1/assign')
      .set(headers)
      .send({
        technicianId: 'TECH-9999',
        date: '2026-12-15',
        startTime: '09:00',
        endTime: '11:00',
      })
      .expect(404);

    await request(app.getHttpServer())
      .patch('/issues/issue-1/assign')
      .set(headers)
      .send({
        technicianId: 'TECH-0001',
        date: '2026-12-15',
        startTime: '11:00',
        endTime: '09:00',
      })
      .expect(400);
  });

  it('records technician status changes and lets the reporter rate a resolved issue', async () => {
    await request(app.getHttpServer())
      .patch('/issues/issue-1/status')
      .set(await authorization(Role.TECHNICIAN, 'other-tech'))
      .send({
        status: IssueStatus.RESOLVED,
        note: 'Unauthorized resolution.',
      })
      .expect(403);

    const techHeaders = await authorization(Role.TECHNICIAN, 'tech-user-1');
    const response = await request(app.getHttpServer())
      .patch('/issues/issue-1/status')
      .set(techHeaders)
      .send({
        status: IssueStatus.RESOLVED,
        note: 'Repair completed and tested.',
      })
      .expect(200);

    expect(response.body.status).toBe(IssueStatus.RESOLVED);
    expect(repairLogs[0].authorId).toBe('tech-user-1');

    const citizenHeaders = await authorization(Role.CITIZEN, 'citizen-1');
    await request(app.getHttpServer())
      .post('/issues/issue-1/rate')
      .set(citizenHeaders)
      .send({ score: 5, comment: 'The repair fixed the leak.' })
      .expect(201);
    expect(ratings).toHaveLength(1);
  });
});
