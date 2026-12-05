import { Injectable, NotFoundException } from '@nestjs/common';
import { IssueStatus, Severity } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';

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

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.issueReport.delete({
      where: { id },
    });
  }
}