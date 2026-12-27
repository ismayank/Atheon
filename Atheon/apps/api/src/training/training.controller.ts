import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  AddExerciseDto,
  CatalogDto,
  CreateExerciseDto,
  HistoryDto,
  JourneyExerciseDto,
  JourneySetDto,
  WorkingWeightDto,
  LogSetDto,
  NotesDto,
  PageDto,
  PlanDto,
  ProgressDto,
  StartDto,
} from './training.dto.js';
import { TrainingProgressService } from './training-progress.service.js';
import { TrainingService } from './training.service.js';

const Id = (name = 'id') => Param(name, ParseUUIDPipe);

@ApiTags('Training')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class TrainingController {
  constructor(
    private readonly training: TrainingService,
    private readonly analytics: TrainingProgressService,
  ) {}

  @Get('exercises')
  exercises(@CurrentUser() user: string, @Query() dto: CatalogDto) {
    return this.training.catalog(user, dto);
  }

  @Post('exercises')
  createExercise(@CurrentUser() user: string, @Body() dto: CreateExerciseDto) {
    return this.training.createExercise(user, dto);
  }

  @Get('workout-plans')
  plans(@CurrentUser() user: string, @Query() dto: PageDto) {
    return this.training.plans(user, dto);
  }

  @Get('workout-plans/:id')
  plan(@CurrentUser() user: string, @Id() id: string) {
    return this.training.plan(user, id);
  }

  @Post('workout-plans')
  createPlan(@CurrentUser() user: string, @Body() dto: PlanDto) {
    return this.training.savePlan(user, dto);
  }

  @Put('workout-plans/:id')
  updatePlan(
    @CurrentUser() user: string,
    @Id() id: string,
    @Body() dto: PlanDto,
  ) {
    return this.training.savePlan(user, dto, id);
  }

  @Delete('workout-plans/:id')
  @HttpCode(204)
  archivePlan(@CurrentUser() user: string, @Id() id: string) {
    return this.training.archivePlan(user, id);
  }

  @Post('workouts')
  start(@CurrentUser() user: string, @Body() dto: StartDto) {
    return this.training.start(user, dto);
  }

  @Get('workouts/history')
  history(@CurrentUser() user: string, @Query() dto: HistoryDto) {
    return this.training.history(user, dto);
  }

  @Get('workouts/progress')
  progress(@CurrentUser() user: string, @Query() dto: ProgressDto) {
    return this.analytics.progress(user, dto.days);
  }

  @Get('workouts/active')
  async active(@CurrentUser() user: string) {
    return { session: await this.training.active(user) };
  }

  @Get('workouts/:id')
  session(@CurrentUser() user: string, @Id() id: string) {
    return this.training.session(user, id);
  }

  @Post('workouts/:id/exercises')
  add(
    @CurrentUser() user: string,
    @Id() id: string,
    @Body() dto: AddExerciseDto,
  ) {
    return this.training.addExercise(user, id, dto);
  }

  @Patch('workouts/:id/exercises/:entryId')
  @HttpCode(204)
  edit(
    @CurrentUser() user: string,
    @Id() id: string,
    @Id('entryId') entryId: string,
    @Body() dto: NotesDto,
  ) {
    return this.training.editExercise(user, id, entryId, dto.notes);
  }

  @Post('workouts/:id/journey-exercises')
  journeyExercise(
    @CurrentUser() user: string,
    @Id() id: string,
    @Body() dto: JourneyExerciseDto,
  ) {
    return this.training.journeyExercise(user, id, dto);
  }

  @Post('workouts/:id/exercises/:entryId/sets')
  addSet(
    @CurrentUser() user: string,
    @Id() id: string,
    @Id('entryId') entry: string,
    @Body() dto: JourneySetDto,
  ) {
    return this.training.saveSet(user, id, entry, dto);
  }

  @Put('workouts/:id/exercises/:entryId/sets/:setId')
  updateSet(
    @CurrentUser() user: string,
    @Id() id: string,
    @Id('entryId') entry: string,
    @Id('setId') set: string,
    @Body() dto: JourneySetDto,
  ) {
    return this.training.saveSet(user, id, entry, dto, set);
  }

  @Delete('workouts/:id/exercises/:entryId/sets/:setId')
  @HttpCode(204)
  removeSet(
    @CurrentUser() user: string,
    @Id() id: string,
    @Id('entryId') entry: string,
    @Id('setId') set: string,
  ) {
    return this.training.removeSet(user, id, entry, set);
  }

  @Put('workouts/:id/exercises/:entryId/working-weight')
  workingWeight(
    @CurrentUser() user: string,
    @Id() id: string,
    @Id('entryId') entry: string,
    @Body() dto: WorkingWeightDto,
  ) {
    return this.training.workingWeight(user, id, entry, dto.weightKg);
  }

  @Delete('workouts/:id/exercises/:entryId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: string,
    @Id() id: string,
    @Id('entryId') entryId: string,
  ) {
    return this.training.removeExercise(user, id, entryId);
  }

  @Post('workouts/:id/sets')
  logSet(
    @CurrentUser() user: string,
    @Id() id: string,
    @Body() dto: LogSetDto,
  ) {
    return this.training.logSet(user, id, dto);
  }

  @Post('workouts/:id/finish')
  @HttpCode(200)
  finish(@CurrentUser() user: string, @Id() id: string) {
    return this.training.end(user, id, 'COMPLETED');
  }

  @Post('workouts/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: string, @Id() id: string) {
    return this.training.end(user, id, 'CANCELLED');
  }
}
