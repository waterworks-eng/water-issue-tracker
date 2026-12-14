import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { IssueStatus } from '@prisma/client';

export class UpdateIssueStatusDto {
  @IsEnum(IssueStatus)
  status: IssueStatus;

  @IsString()
  @IsNotEmpty()
  note: string;
}
