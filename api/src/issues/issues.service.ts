import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IssueCategory,
  IssueStatus,
  Prisma,
  Role,
  Severity,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateIssueDto } from './dto/create-issue.dto';
import { CreateRatingDto } from './dto/create-rating.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';

const issueDetails = {
  reporter: { select: { id: true, name: true, ward: true } },
  assignedTech: {
    select: { id: true, technicianId: true, name: true, ward: true },
  },
  repairLogs: {
    orderBy: { createdAt: 'asc' },
    include: {
      author: { select: { id: true, name: true, role: true, ward: true } },
    },
  },
  dispatchSlots: {
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    include: {
      technician: {
        select: { id: true, technicianId: true, name: true, ward: true },
      },
    },
  },
  ratings: {
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { id: true, name: true, ward: true } } },
  },
} satisfies Prisma.IssueReportInclude;

@Injectable()
export class IssuesService {
  constructor(private readonly prisma: PrismaService) {}

  create(reporterId: string, dto: CreateIssueDto) {
    const slaDeadline = new Date(Date.now() + 48 * 60 * 60 * 1000);
    return this.prisma.issueReport.create({
      data: {
        title: dto.title,
        description: dto.description,
        category: dto.category,
        severity: dto.severity ?? Severity.MEDIUM,
        locationText: dto.locationText,
        ward: dto.ward,
        slaDeadline,
        reporterId,
        repairLogs: {
          create: {
            statusAfter: IssueStatus.OPEN,
            note: 'Issue reported.',
            authorId: reporterId,
          },
        },
      },
      include: issueDetails,
    }).then((issue) => ({ ...issue, hasUpvoted: false }));
  }

  async findAll(
    filters: {
      ward?: string;
      status?: IssueStatus;
      category?: IssueCategory;
      search?: string;
    },
    userId: string,
  ) {
    const where: Prisma.IssueReportWhereInput = {};
    if (filters.ward) where.ward = filters.ward;
    if (filters.status) where.status = filters.status;
    if (filters.category) where.category = filters.category;
    if (filters.search?.trim()) {
      const search = filters.search.trim();
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { locationText: { contains: search, mode: 'insensitive' } },
        { ward: { contains: search, mode: 'insensitive' } },
      ];
    }

    const issues = await this.prisma.issueReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: this.issueDetailsForUser(userId),
    });
    return issues.map((issue) => this.withUpvoteState(issue));
  }

  async findOne(id: string, userId: string) {
    const issue = await this.prisma.issueReport.findUnique({
      where: { id },
      include: this.issueDetailsForUser(userId),
    });
    if (!issue) {
      throw new NotFoundException('Issue report not found');
    }
    return this.withUpvoteState(issue);
  }

  async update(id: string, dto: UpdateIssueDto) {
    await this.requireIssue(this.prisma, id);
    const data: Prisma.IssueReportUncheckedUpdateInput = {};

    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.severity !== undefined) data.severity = dto.severity;

    return this.prisma.issueReport.update({
      where: { id },
      data,
      include: issueDetails,
    });
  }

  async assignTechnician(
    issueId: string,
    actorId: string,
    dto: AssignTechnicianDto,
  ) {
    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('End time must be later than start time');
    }

    return this.prisma.$transaction(async (transaction) => {
      await this.requireIssue(transaction, issueId);
      const technician = await this.findTechnician(
        dto.technicianId,
        transaction,
      );

      await transaction.issueReport.update({
        where: { id: issueId },
        data: {
          assignedTechId: technician.id,
          status: IssueStatus.ASSIGNED,
          resolvedAt: null,
        },
      });
      await transaction.dispatchSlot.create({
        data: {
          technicianId: technician.id,
          issueId,
          date: dto.date,
          startTime: dto.startTime,
          endTime: dto.endTime,
        },
      });
      await transaction.repairLog.create({
        data: {
          issueId,
          authorId: actorId,
          statusAfter: IssueStatus.ASSIGNED,
          note: `Assigned to ${technician.technicianId ?? technician.id} for dispatch.`,
        },
      });

      return transaction.issueReport.findUnique({
        where: { id: issueId },
        include: issueDetails,
      });
    });
  }

  async updateStatus(
    issueId: string,
    actorId: string,
    actorRole: Role,
    dto: UpdateIssueStatusDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const issue = await this.requireIssue(transaction, issueId);
      if (
        actorRole === Role.TECHNICIAN &&
        issue.assignedTechId !== actorId
      ) {
        throw new ForbiddenException(
          'Technicians can update only issues assigned to them',
        );
      }

      await transaction.issueReport.update({
        where: { id: issueId },
        data: {
          status: dto.status,
          resolvedAt:
            dto.status === IssueStatus.RESOLVED ? new Date() : null,
        },
      });
      await transaction.repairLog.create({
        data: {
          issueId,
          authorId: actorId,
          statusAfter: dto.status,
          note: dto.note,
        },
      });
      return transaction.issueReport.findUnique({
        where: { id: issueId },
        include: issueDetails,
      });
    });
  }

  async toggleUpvote(issueId: string, userId: string) {
    return this.prisma.$transaction(async (transaction) => {
      await this.requireIssue(transaction, issueId);
      const where = { userId_issueId: { userId, issueId } };
      const existing = await transaction.issueUpvote.findUnique({ where });

      if (existing) {
        await transaction.issueUpvote.delete({ where });
        await transaction.issueReport.update({
          where: { id: issueId },
          data: { upvoteCount: { decrement: 1 } },
        });
      } else {
        await transaction.issueUpvote.create({
          data: { userId, issueId },
        });
        await transaction.issueReport.update({
          where: { id: issueId },
          data: { upvoteCount: { increment: 1 } },
        });
      }

      return transaction.issueReport.findUnique({
        where: { id: issueId },
        include: issueDetails,
      }).then((issue) => (issue ? { ...issue, hasUpvoted: !existing } : null));
    });
  }

  async rate(issueId: string, userId: string, dto: CreateRatingDto) {
    return this.prisma.$transaction(async (transaction) => {
      const issue = await this.requireIssue(transaction, issueId);
      if (issue.reporterId !== userId) {
        throw new ForbiddenException('Only the issue reporter can rate this repair');
      }
      if (issue.status !== IssueStatus.RESOLVED) {
        throw new BadRequestException('Only resolved issues can be rated');
      }

      try {
        await transaction.repairRating.create({
          data: {
            issueId,
            userId,
            score: dto.score,
            comment: dto.comment,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException('You have already rated this repair');
        }
        throw error;
      }

      return transaction.issueReport.findUnique({
        where: { id: issueId },
        include: issueDetails,
      });
    });
  }

  async remove(id: string) {
    const issue = await this.prisma.issueReport.findUnique({ where: { id } });
    if (!issue) {
      throw new NotFoundException('Issue report not found');
    }
    return this.prisma.issueReport.delete({
      where: { id },
    });
  }

  private issueDetailsForUser(userId: string): Prisma.IssueReportInclude {
    return {
      ...issueDetails,
      upvotes: { where: { userId }, select: { id: true } },
    };
  }

  private withUpvoteState<T extends { upvotes: unknown[] }>(issue: T) {
    const { upvotes, ...report } = issue;
    return { ...report, hasUpvoted: upvotes.length > 0 };
  }

  private async findTechnician(
    technicianId: string,
    transaction: Prisma.TransactionClient = this.prisma,
  ) {
    const technician = await transaction.user.findFirst({
      where: {
        role: Role.TECHNICIAN,
        OR: [{ id: technicianId }, { technicianId }],
      },
      select: { id: true, technicianId: true },
    });
    if (!technician) {
      throw new NotFoundException('Technician not found');
    }
    return technician;
  }

  private async requireIssue(
    transaction: Prisma.TransactionClient,
    issueId: string,
  ) {
    const issue = await transaction.issueReport.findUnique({
      where: { id: issueId },
      select: {
        id: true,
        reporterId: true,
        status: true,
        assignedTechId: true,
      },
    });
    if (!issue) {
      throw new NotFoundException('Issue report not found');
    }
    return issue;
  }
}
