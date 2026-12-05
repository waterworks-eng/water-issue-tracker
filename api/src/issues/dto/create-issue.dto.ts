// api/src/issues/dto/create-issue.dto.ts
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { IssueCategory, Severity } from '@prisma/client';

export class CreateIssueDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsEnum(IssueCategory)
  category: IssueCategory;

  @IsOptional()
  @IsEnum(Severity)
  severity?: Severity;

  @IsString()
  @IsNotEmpty()
  locationText: string;

  @IsString()
  @IsNotEmpty()
  ward: string;
}