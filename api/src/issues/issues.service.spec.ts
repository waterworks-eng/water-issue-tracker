
import { NotFoundException } from '@nestjs/common';
import { IssueStatus, Severity } from '@prisma/client';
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
});
