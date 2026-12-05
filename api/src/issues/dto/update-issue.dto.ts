// api/src/issues/dto/update-issue.dto.ts
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { IssueStatus, Severity } from '@prisma/client';

export class UpdateIssueDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;

  @IsOptional()
  @IsEnum(IssueStatus)
  status?: IssueStatus;

  @IsOptional()
  @IsString()
  assignedTechId?: string;
}