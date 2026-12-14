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
import { IssueCategory, IssueStatus } from '@prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AssignTechnicianDto } from './dto/assign-technician.dto';
import { CreateIssueDto } from './dto/create-issue.dto';
import { CreateRatingDto } from './dto/create-rating.dto';
import { UpdateIssueDto } from './dto/update-issue.dto';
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
    @Req() req: { user: { userId: string } },
    @Query('ward') ward?: string,
    @Query('status') status?: IssueStatus,
    @Query('category') category?: IssueCategory,
    @Query('search') search?: string,
  ) {
    return this.issuesService.findAll(
      { ward, status, category, search },
      req.user.userId,
    );
  }

  @Get(':id')
  @Roles('CITIZEN', 'TECHNICIAN', 'ADMIN')
  findOne(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.issuesService.findOne(id, req.user.userId);
  }

  @Patch(':id')
  @Roles('ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateIssueDto) {
    return this.issuesService.update(id, dto);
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
    @Req() req: { user: { userId: string; role: 'TECHNICIAN' | 'ADMIN' } },
    @Body() dto: UpdateIssueStatusDto,
  ) {
    return this.issuesService.updateStatus(
      id,
      req.user.userId,
      req.user.role,
      dto,
    );
  }

  @Post(':id/upvote')
  @Roles('CITIZEN', 'TECHNICIAN', 'ADMIN')
  toggleUpvote(@Param('id') id: string, @Req() req: { user: { userId: string } }) {
    return this.issuesService.toggleUpvote(id, req.user.userId);
  }

  @Post(':id/rate')
  @Roles('CITIZEN')
  rate(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateRatingDto,
  ) {
    return this.issuesService.rate(id, req.user.userId, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id') id: string) {
    return this.issuesService.remove(id);
  }
}