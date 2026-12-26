import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ReportsService } from './reports.service.js';

class ReportQuery {
  @ApiPropertyOptional({
    description:
      'Inclusive end date in your configured timezone (default: today)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
}

@Controller()
@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  daily(@CurrentUser() userId: string, @Query() query: ReportQuery) {
    return this.reports.daily(userId, query.date);
  }

  @Get('analytics/weekly')
  weekly(@CurrentUser() userId: string, @Query() query: ReportQuery) {
    return this.reports.weekly(userId, query.date);
  }
}
