import { PrismaClient, Role, IssueCategory, Severity, IssueStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo accounts in production');
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Seed Users across all 3 roles
  const admin = await prisma.user.upsert({
    where: { email: 'admin@majiwatch.org' },
    update: {},
    create: {
      email: 'admin@majiwatch.org',
      passwordHash,
      name: 'Amina Hassan (Water Coordinator)',
      role: Role.ADMIN,
      ward: 'Township',
    },
  });

  const tech1 = await prisma.user.upsert({
    where: { email: 'tech1@majiwatch.org' },
    update: {},
    create: {
      email: 'tech1@majiwatch.org',
      passwordHash,
      name: 'David Kamau (Field Plumber)',
      role: Role.TECHNICIAN,
      ward: 'Galbet',
    },
  });

  const tech2 = await prisma.user.upsert({
    where: { email: 'tech2@majiwatch.org' },
    update: {},
    create: {
      email: 'tech2@majiwatch.org',
      passwordHash,
      name: 'Fatuma Ali (Borehole Specialist)',
      role: Role.TECHNICIAN,
      ward: 'Waberi',
    },
  });

  const citizen1 = await prisma.user.upsert({
    where: { email: 'citizen1@majiwatch.org' },
    update: {},
    create: {
      email: 'citizen1@majiwatch.org',
      passwordHash,
      name: 'Abdi Mohamed',
      role: Role.CITIZEN,
      ward: 'Galbet',
    },
  });

  const citizen2 = await prisma.user.upsert({
    where: { email: 'citizen2@majiwatch.org' },
    update: {},
    create: {
      email: 'citizen2@majiwatch.org',
      passwordHash,
      name: 'Grace Wanjiku',
      role: Role.CITIZEN,
      ward: 'Iftin',
    },
  });

  // 2. Seed Sample Issues
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in72Hours = new Date(now.getTime() + 72 * 60 * 60 * 1000);
  const pastDue = new Date(now.getTime() - 6 * 60 * 60 * 1000); // Overdue SLA example

  const issue1 = await prisma.issueReport.create({
    data: {
      title: 'Main Distribution Pipe Burst Near Market Junction',
      description: 'High-pressure clean water gushing onto the main access road for 6 hours; nearby kiosks have lost pressure.',
      category: IssueCategory.BURST_PIPE,
      severity: Severity.CRITICAL,
      status: IssueStatus.ASSIGNED,
      locationText: 'Central Market Road, Opposite Bus Stage',
      ward: 'Galbet',
      upvoteCount: 2,
      slaDeadline: pastDue,
      reporterId: citizen1.id,
      assignedTechId: tech1.id,
      upvotes: {
        create: [{ userId: citizen1.id }, { userId: citizen2.id }],
      },
      repairLogs: {
        create: [
          {
            statusAfter: IssueStatus.OPEN,
            note: 'Issue reported by resident.',
            authorId: citizen1.id,
          },
          {
            statusAfter: IssueStatus.ASSIGNED,
            note: 'Prioritized as CRITICAL and assigned to Field Plumber David Kamau.',
            authorId: admin.id,
          },
        ],
      },
      dispatchSlots: {
        create: {
          technicianId: tech1.id,
          date: now.toISOString().split('T')[0],
          startTime: '09:00',
          endTime: '11:00',
        },
      },
    },
  });

  const issue2 = await prisma.issueReport.create({
    data: {
      title: 'Solar Borehole Pump Failing to Start',
      description: 'Community borehole inverter trips every morning after 15 minutes of pumping.',
      category: IssueCategory.BOREHOLE,
      severity: Severity.HIGH,
      status: IssueStatus.OPEN,
      locationText: 'Waberi Primary School Borehole #2',
      ward: 'Waberi',
      upvoteCount: 1,
      slaDeadline: in24Hours,
      reporterId: citizen2.id,
      upvotes: {
        create: [{ userId: citizen2.id }],
      },
      repairLogs: {
        create: [
          {
            statusAfter: IssueStatus.OPEN,
            note: 'Borehole pump failure reported.',
            authorId: citizen2.id,
          },
        ],
      },
    },
  });

  const issue3 = await prisma.issueReport.create({
    data: {
      title: 'Blocked Storm Drain Causing Stagnant Runoff',
      description: 'Silt and plastic debris blocking culvert; stagnant water pooling near residential plots.',
      category: IssueCategory.BLOCKED_DRAINAGE,
      severity: Severity.MEDIUM,
      status: IssueStatus.RESOLVED,
      locationText: 'Iftin East Culvert Line 4',
      ward: 'Iftin',
      upvoteCount: 1,
      slaDeadline: in72Hours,
      resolvedAt: now,
      reporterId: citizen2.id,
      assignedTechId: tech2.id,
      upvotes: {
        create: [{ userId: citizen2.id }],
      },
      repairLogs: {
        create: [
          {
            statusAfter: IssueStatus.OPEN,
            note: 'Drainage blockage reported.',
            authorId: citizen2.id,
          },
          {
            statusAfter: IssueStatus.RESOLVED,
            note: 'Cleared 40m of culvert silt and restored drainage flow.',
            authorId: tech2.id,
          },
        ],
      },
    },
  });

  console.log('Seed completed:', { admin: admin.email, tech1: tech1.email, citizen1: citizen1.email, issues: [issue1.id, issue2.id, issue3.id] });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });