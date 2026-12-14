import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IssueStatus } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateIssueDto } from './dto/create-issue.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { UpdateIssueStatusDto } from './dto/update-issue-status.dto';
import { IssuesService } from './issues.service';

@UseGuards(AuthGuard('jwt'), RolesGuard)
@Controller('issues')
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Post()
  @Roles('CITIZEN', 'TECHNICIAN', 'ADMIN')
  create(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateIssueDto,
  ) {
    return this.issuesService.create(req.user.userId, dto);
  }

  @Get()
  @Roles('CITIZEN', 'TECHNICIAN', 'ADMIN')
  findAll(
    @Query('ward') ward?: string,
    @Query('status') status?: IssueStatus,
  ) {
    return this.issuesService.findAll({ ward, status });
  }

  @Get(':id')
  @Roles('CITIZEN', 'TECHNICIAN', 'ADMIN')
  findOne(@Param('id') id: string) {
    return this.issuesService.findOne(id);
  }

  @Post(':id/upvote')
  @Roles('CITIZEN', 'TECHNICIAN', 'ADMIN')
  upvote(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.issuesService.upvote(req.user.userId, id);
  }

  @Patch(':id/assign')
  @Roles('ADMIN')
  assignTechnician(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
    @Body() dto: AssignTechnicianDto,
  ) {
    return this.issuesService.assignTechnician(id, req.user.userId, dto);
  }

  @Patch(':id/status')
  @Roles('TECHNICIAN', 'ADMIN')
  updateStatus(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
    @Body() dto: UpdateIssueStatusDto,
  ) {
    return this.issuesService.updateStatus(id, req.user.userId, dto);
  }

  @Patch(':id')
  @Roles('TECHNICIAN', 'ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateIssueDto) {
    return this.issuesService.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.issuesService.remove(id);
  }
}
