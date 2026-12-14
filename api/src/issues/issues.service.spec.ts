
import { NotFoundException } from '@nestjs/common';
import { IssueStatus, Severity, Role } from '@prisma/client';
import { IssuesService } from './issues.service';
import { PrismaService } from '../prisma/prisma.service';

describe('IssuesService', () => {
  let service: IssuesService;

  const prisma = {
    issueReport: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    user: { findUnique: jest.fn() },
    dispatchSlot: { findFirst: jest.fn(), create: jest.fn() },
    repairLog: { create: jest.fn() },
    issueUpvote: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new IssuesService(prisma as unknown as PrismaService);
  });

  it('creates an issue with MEDIUM severity and a 48-hour SLA', async () => {
    prisma.issueReport.create.mockResolvedValue({ id: 'issue-1' });

    await service.create('citizen-1', {
      title: 'Broken pipe',
      description: 'Water is leaking',
      category: 'WATER',
      locationText: 'Main Street',
      ward: 'Ward 1',
    } as any);

    const data = prisma.issueReport.create.mock.calls[0][0].data;

    expect(data.reporterId).toBe('citizen-1');
    expect(data.severity).toBe(Severity.MEDIUM);
    expect(data.slaDeadline).toBeInstanceOf(Date);
    expect(data.slaDeadline.getTime()).toBeGreaterThan(Date.now());
  });

  it('throws NotFoundException when an issue does not exist', async () => {
    prisma.issueReport.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing-id'))
      .rejects.toThrow(NotFoundException);
  });

  it('sets resolvedAt when an issue is resolved', async () => {
    prisma.issueReport.findUnique.mockResolvedValue({ id: 'issue-1' });
    prisma.issueReport.update.mockResolvedValue({ id: 'issue-1' });

    await service.update('issue-1', {
      status: IssueStatus.RESOLVED,
    } as any);

    const data = prisma.issueReport.update.mock.calls[0][0].data;

    expect(data.status).toBe(IssueStatus.RESOLVED);
    expect(data.resolvedAt).toBeInstanceOf(Date);
  });

  it('adds an upvote when the user has not upvoted before', async () => {
    prisma.issueReport.findUnique.mockResolvedValue({ id: 'issue-1' });
    prisma.issueUpvote.findUnique.mockResolvedValue(null);
    prisma.issueUpvote.create.mockResolvedValue({});
    prisma.issueReport.update.mockResolvedValue({
      id: 'issue-1',
      upvoteCount: 1,
    });

    await service.upvote('citizen-1', 'issue-1');

    expect(prisma.issueUpvote.create).toHaveBeenCalled();
    expect(prisma.issueReport.update).toHaveBeenCalledWith({
      where: { id: 'issue-1' },
      data: { upvoteCount: { increment: 1 } },
    });
  });

  it('removes an existing upvote when the user votes again', async () => {
    prisma.issueReport.findUnique.mockResolvedValue({ id: 'issue-1' });
    prisma.issueUpvote.findUnique.mockResolvedValue({
      userId: 'citizen-1',
      issueId: 'issue-1',
    });
    prisma.issueUpvote.delete.mockResolvedValue({});
    prisma.issueReport.update.mockResolvedValue({
      id: 'issue-1',
      upvoteCount: 0,
    });

    await service.upvote('citizen-1', 'issue-1');

    expect(prisma.issueUpvote.delete).toHaveBeenCalled();
    expect(prisma.issueReport.update).toHaveBeenCalledWith({
      where: { id: 'issue-1' },
      data: { upvoteCount: { decrement: 1 } },
    });
  });

  it('assigns a technician and records the dispatch and repair log', async () => {
    prisma.issueReport.findUnique.mockResolvedValue({ id: 'issue-1' });
    prisma.user.findUnique.mockResolvedValue({
      id: 'tech-1',
      role: Role.TECHNICIAN,
    });
    prisma.dispatchSlot.findFirst.mockResolvedValue(null);
    prisma.dispatchSlot.create.mockResolvedValue({});
    prisma.issueReport.update.mockResolvedValue({
      id: 'issue-1',
      assignedTechId: 'tech-1',
      status: IssueStatus.ASSIGNED,
    });
    prisma.repairLog.create.mockResolvedValue({});

    await service.assignTechnician('issue-1', 'admin-1', {
      technicianId: 'tech-1',
      date: '2026-12-15',
      startTime: '09:00',
      endTime: '10:00',
    });

    expect(prisma.dispatchSlot.create).toHaveBeenCalled();
    expect(prisma.issueReport.update).toHaveBeenCalledWith({
      where: { id: 'issue-1' },
      data: {
        assignedTechId: 'tech-1',
        status: IssueStatus.ASSIGNED,
      },
    });
    expect(prisma.repairLog.create).toHaveBeenCalled();
  });

  it('rejects a technician assignment when a dispatch overlaps', async () => {
    prisma.issueReport.findUnique.mockResolvedValue({ id: 'issue-1' });
    prisma.user.findUnique.mockResolvedValue({
      id: 'tech-1',
      role: Role.TECHNICIAN,
    });
    prisma.dispatchSlot.findFirst.mockResolvedValue({
      id: 'existing-slot',
    });

    await expect(
      service.assignTechnician('issue-1', 'admin-1', {
        technicianId: 'tech-1',
        date: '2026-12-15',
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).rejects.toThrow('Technician already has a dispatch during this time');

    expect(prisma.dispatchSlot.create).not.toHaveBeenCalled();
  });

  it('updates issue status and records the repair note', async () => {
    prisma.issueReport.findUnique.mockResolvedValue({ id: 'issue-1' });
    prisma.issueReport.update.mockResolvedValue({
      id: 'issue-1',
      status: IssueStatus.IN_PROGRESS,
    });
    prisma.repairLog.create.mockResolvedValue({});

    await service.updateStatus('issue-1', 'tech-1', {
      status: IssueStatus.IN_PROGRESS,
      note: 'Technician started repairs',
    });

    expect(prisma.issueReport.update).toHaveBeenCalled();
    expect(prisma.repairLog.create).toHaveBeenCalledWith({
      data: {
        issueId: 'issue-1',
        authorId: 'tech-1',
        statusAfter: IssueStatus.IN_PROGRESS,
        note: 'Technician started repairs',
      },
    });
  });
});
