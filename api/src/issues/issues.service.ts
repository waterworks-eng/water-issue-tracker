import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IssueStatus, Role, Severity } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';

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
      },
    });
  }

  findAll(filters: { ward?: string; status?: IssueStatus }) {
    return this.prisma.issueReport.findMany({
      where: {
        ...(filters.ward ? { ward: filters.ward } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const issue = await this.prisma.issueReport.findUnique({
      where: { id },
    });
    if (!issue) {
      throw new NotFoundException('Issue report not found');
    }
    return issue;
  }

  async update(id: string, dto: UpdateIssueDto) {
    await this.findOne(id);
    const resolvedAt =
      dto.status === IssueStatus.RESOLVED ? new Date() : undefined;

    return this.prisma.issueReport.update({
      where: { id },
      data: {
        ...dto,
        ...(resolvedAt ? { resolvedAt } : {}),
      },
    });
  }

  async upvote(userId: string, issueId: string) {
    const issue = await this.findOne(issueId);

    const existing = await this.prisma.issueUpvote.findUnique({
      where: {
        userId_issueId: { userId, issueId },
      },
    });

    if (existing) {
      await this.prisma.issueUpvote.delete({
        where: { userId_issueId: { userId, issueId } },
      });

      return this.prisma.issueReport.update({
        where: { id: issueId },
        data: { upvoteCount: { decrement: 1 } },
      });
    }

    await this.prisma.issueUpvote.create({
      data: { userId, issueId },
    });

    return this.prisma.issueReport.update({
      where: { id: issueId },
      data: { upvoteCount: { increment: 1 } },
    });
  }

  async assignTechnician(
    issueId: string,
    authorId: string,
    dto: AssignTechnicianDto,
  ) {
    await this.findOne(issueId);

    if (dto.endTime <= dto.startTime) {
      throw new BadRequestException('End time must be after start time');
    }

    const technician = await this.prisma.user.findUnique({
      where: { id: dto.technicianId },
    });

    if (!technician || technician.role !== Role.TECHNICIAN) {
      throw new NotFoundException('Technician not found');
    }

    const conflict = await this.prisma.dispatchSlot.findFirst({
      where: {
        technicianId: dto.technicianId,
        date: dto.date,
        startTime: { lt: dto.endTime },
        endTime: { gt: dto.startTime },
      },
    });

    if (conflict) {
      throw new ConflictException(
        'Technician already has a dispatch during this time',
      );
    }

    await this.prisma.dispatchSlot.create({
      data: {
        technicianId: dto.technicianId,
        issueId,
        date: dto.date,
        startTime: dto.startTime,
        endTime: dto.endTime,
      },
    });

    const updatedIssue = await this.prisma.issueReport.update({
      where: { id: issueId },
      data: {
        assignedTechId: dto.technicianId,
        status: IssueStatus.ASSIGNED,
      },
    });

    await this.prisma.repairLog.create({
      data: {
        issueId,
        authorId,
        statusAfter: IssueStatus.ASSIGNED,
        note: `Technician assigned and scheduled for ${dto.date} (${dto.startTime}-${dto.endTime}).`,
      },
    });

    return updatedIssue;
  }

  async updateStatus(
    issueId: string,
    authorId: string,
    dto: UpdateIssueStatusDto,
  ) {
    const updatedIssue = await this.update(issueId, {
      status: dto.status,
    });

    await this.prisma.repairLog.create({
      data: {
        issueId,
        authorId,
        statusAfter: dto.status,
        note: dto.note,
      },
    });

    return updatedIssue;
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.issueReport.delete({
      where: { id },
    });
  }
}
