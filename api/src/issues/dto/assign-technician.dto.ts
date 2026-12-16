import { IsDateString, IsNotEmpty, IsString, Matches } from 'class-validator';

export class AssignTechnicianDto {
  @IsString()
  @IsNotEmpty()
  technicianId: string;

  @IsDateString({ strict: true })
  date: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime: string;
}
