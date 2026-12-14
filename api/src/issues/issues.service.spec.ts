import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { IssueCategory, IssueStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IssuesService } from './issues.service';

describe('IssuesService', () => {
  const transaction = {
    issueReport: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findFirst: jest.fn(),
    },
    issueUpvote: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    dispatchSlot: {
      create: jest.fn(),
    },
    repairLog: {
      create: jest.fn(),
    },
    repairRating: {
      create: jest.fn(),
    },
  };
  const prismaMock = {
    ...transaction,
    $transaction: jest.fn(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  let service: IssuesService;

  beforeEach(() => {
    jest.clearAllMocks();
    transaction.issueReport.findUnique.mockResolvedValue({
      id: 'issue-1',
      reporterId: 'citizen-1',
      status: IssueStatus.OPEN,
      assignedTechId: 'tech-user-1',
      upvotes: [],
    });
    transaction.issueReport.findMany.mockResolvedValue([
      { id: 'issue-1', upvotes: [] },
    ]);
    transaction.user.findFirst.mockResolvedValue({
      id: 'tech-user-1',
      technicianId: 'TECH-0001',
    });
    transaction.issueUpvote.findUnique.mockResolvedValue(null);
    transaction.issueReport.update.mockResolvedValue({ id: 'issue-1' });
    transaction.issueUpvote.create.mockResolvedValue({ id: 'upvote-1' });
    transaction.issueUpvote.delete.mockResolvedValue({ id: 'upvote-1' });
    transaction.dispatchSlot.create.mockResolvedValue({ id: 'slot-1' });
    transaction.repairLog.create.mockResolvedValue({ id: 'log-1' });
    transaction.repairRating.create.mockResolvedValue({ id: 'rating-1' });
    service = new IssuesService(prismaMock as unknown as PrismaService);
  });

  it('applies category and text filters and returns the caller upvote state', async () => {
    const issues = await service.findAll(
      { category: IssueCategory.BURST_PIPE, search: ' Market ' },
      'citizen-1',
    );

    expect(transaction.issueReport.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: IssueCategory.BURST_PIPE,
          OR: expect.arrayContaining([
            {
              title: {
                contains: 'Market',
                mode: 'insensitive',
              },
            },
          ]),
        }),
        include: expect.objectContaining({
          upvotes: {
            where: { userId: 'citizen-1' },
            select: { id: true },
          },
        }),
      }),
    );
    expect(issues[0].hasUpvoted).toBe(false);
  });

  it('creates a dispatch slot and audit entry when assigning a technician', async () => {
    await service.assignTechnician('issue-1', 'admin-1', {
      technicianId: 'TECH-0001',
      date: '2026-12-15',
      startTime: '09:00',
      endTime: '11:00',
    });

    expect(transaction.issueReport.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          assignedTechId: 'tech-user-1',
          status: IssueStatus.ASSIGNED,
          resolvedAt: null,
        },
      }),
    );
    expect(transaction.dispatchSlot.create).toHaveBeenCalledWith({
      data: {
        technicianId: 'tech-user-1',
        issueId: 'issue-1',
        date: '2026-12-15',
        startTime: '09:00',
        endTime: '11:00',
      },
    });
    expect(transaction.repairLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          authorId: 'admin-1',
          statusAfter: IssueStatus.ASSIGNED,
        }),
      }),
    );
    expect(transaction.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          role: Role.TECHNICIAN,
          OR: [
            { id: 'TECH-0001' },
            { technicianId: 'TECH-0001' },
          ],
        },
      }),
    );
  });

  it('rejects an unknown technician without creating a dispatch slot', async () => {
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      service.assignTechnician('issue-1', 'admin-1', {
        technicianId: 'TECH-9999',
        date: '2026-12-15',
        startTime: '09:00',
        endTime: '11:00',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(transaction.dispatchSlot.create).not.toHaveBeenCalled();
  });

  it('rejects a dispatch whose end time is not after its start time', async () => {
    await expect(
      service.assignTechnician('issue-1', 'admin-1', {
        technicianId: 'TECH-0001',
        date: '2026-12-15',
        startTime: '11:00',
        endTime: '09:00',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('toggles an upvote on and off while updating the persisted count', async () => {
    const upvoted = await service.toggleUpvote('issue-1', 'citizen-1');
    expect(upvoted?.hasUpvoted).toBe(true);
    expect(transaction.issueUpvote.create).toHaveBeenCalledWith({
      data: { userId: 'citizen-1', issueId: 'issue-1' },
    });
    expect(transaction.issueReport.update).toHaveBeenCalledWith({
      where: { id: 'issue-1' },
      data: { upvoteCount: { increment: 1 } },
    });

    jest.clearAllMocks();
    transaction.issueReport.findUnique.mockResolvedValue({
      id: 'issue-1',
      reporterId: 'citizen-1',
      status: IssueStatus.OPEN,
    });
    transaction.issueUpvote.findUnique.mockResolvedValue({ id: 'upvote-1' });

    const unvoted = await service.toggleUpvote('issue-1', 'citizen-1');
    expect(unvoted?.hasUpvoted).toBe(false);
    expect(transaction.issueUpvote.delete).toHaveBeenCalledWith({
      where: { userId_issueId: { userId: 'citizen-1', issueId: 'issue-1' } },
    });
    expect(transaction.issueReport.update).toHaveBeenCalledWith({
      where: { id: 'issue-1' },
      data: { upvoteCount: { decrement: 1 } },
    });
  });

  it('records status changes with the actor and resolution timestamp', async () => {
    await service.updateStatus('issue-1', 'tech-user-1', Role.TECHNICIAN, {
      status: IssueStatus.RESOLVED,
      note: 'Repair completed and tested.',
    });

    expect(transaction.issueReport.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: IssueStatus.RESOLVED,
          resolvedAt: expect.any(Date),
        }),
      }),
    );
    expect(transaction.repairLog.create).toHaveBeenCalledWith({
      data: {
        issueId: 'issue-1',
        authorId: 'tech-user-1',
        statusAfter: IssueStatus.RESOLVED,
        note: 'Repair completed and tested.',
      },
    });
  });

  it('prevents a technician from updating an issue assigned to someone else', async () => {
    await expect(
      service.updateStatus('issue-1', 'other-tech', Role.TECHNICIAN, {
        status: IssueStatus.RESOLVED,
        note: 'Unauthorized resolution.',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(transaction.issueReport.update).not.toHaveBeenCalled();
  });

  it('allows only the reporter to rate a resolved issue', async () => {
    transaction.issueReport.findUnique.mockResolvedValue({
      id: 'issue-1',
      reporterId: 'citizen-1',
      status: IssueStatus.RESOLVED,
    });

    await service.rate('issue-1', 'citizen-1', {
      score: 5,
      comment: 'The repair fixed the leak.',
    });
    expect(transaction.repairRating.create).toHaveBeenCalledWith({
      data: {
        issueId: 'issue-1',
        userId: 'citizen-1',
        score: 5,
        comment: 'The repair fixed the leak.',
      },
    });

    await expect(
      service.rate('issue-1', 'another-citizen', { score: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
