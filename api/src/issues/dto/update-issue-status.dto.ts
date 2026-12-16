import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IssueStatus } from '@prisma/client';

export class UpdateIssueStatusDto {
  @IsEnum(IssueStatus)
  status: IssueStatus;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  note: string;
}
