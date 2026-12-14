import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class AssignTechnicianDto {
  @IsString()
  @IsNotEmpty()
  technicianId: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime: string;
}
