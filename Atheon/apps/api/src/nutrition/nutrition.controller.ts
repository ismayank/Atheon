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
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { NutritionService } from './nutrition.service.js';
import {
  CreateMealDto,
  DailyDto,
  MealHistoryDto,
  SearchFoodDto,
  UpdateMealDto,
} from './nutrition.dto.js';
import {
  DailyResultDto,
  FoodResultDto,
  MealResultDto,
} from './nutrition-response.dto.js';

@ApiTags('Nutrition')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
@ApiBadRequestResponse({ description: 'Invalid input.' })
@UseGuards(JwtAuthGuard)
@Controller()
export class NutritionController {
  constructor(private readonly service: NutritionService) {}

  @Get('food/search')
  @ApiOperation({
    summary:
      'Search the local Indian food catalog; all values are estimates per listed serving.',
  })
  @ApiOkResponse({ type: [FoodResultDto] })
  search(@Query() query: SearchFoodDto) {
    return this.service.search(query.q);
  }

  @Post('meals')
  @ApiOperation({
    summary: 'Log one food entry',
    description:
      'Send foodId and an optional serving count (default 1), or name and calories plus optional nutrients for the whole entry. Energy is kcal; nutrients are grams.',
  })
  @ApiCreatedResponse({ type: MealResultDto })
  create(@CurrentUser() userId: string, @Body() dto: CreateMealDto) {
    return this.service.create(userId, dto);
  }

  @Get('food/custom')
  customFoods(@CurrentUser() userId: string) {
    return this.service.customFoods(userId);
  }

  @Post('food/custom/log')
  logCustom(@CurrentUser() userId: string, @Body() dto: CreateMealDto) {
    return this.service.create(userId, dto, true);
  }

  @Get('meals')
  @ApiOperation({
    summary: 'Page through your meals, latest consumption first.',
  })
  @ApiOkResponse({ type: [MealResultDto] })
  history(@CurrentUser() userId: string, @Query() dto: MealHistoryDto) {
    return this.service.history(userId, dto);
  }

  @Get('meals/:id')
  @ApiOperation({ summary: 'Read one of your meals.' })
  @ApiOkResponse({ type: MealResultDto })
  @ApiNotFoundResponse({ description: 'Meal not found.' })
  detail(
    @CurrentUser() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.detail(userId, id);
  }

  @Patch('meals/:id')
  @ApiOperation({
    summary: 'Edit one of your meals.',
    description:
      'Supply foodId and quantity to recalculate from the catalog. Without foodId, edits change only the supplied fields; nutrients are whole-entry totals.',
  })
  @ApiOkResponse({ type: MealResultDto })
  @ApiNotFoundResponse({ description: 'Meal not found.' })
  edit(
    @CurrentUser() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMealDto,
  ) {
    return this.service.edit(userId, id, dto);
  }

  @Delete('meals/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete one of your meals.' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Meal not found.' })
  remove(
    @CurrentUser() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(userId, id);
  }

  @Get('nutrition/day-entries')
  @ApiOperation({ summary: 'List your logged meals for a local calendar day.' })
  @ApiOkResponse({ type: [MealResultDto] })
  dayEntries(@CurrentUser() userId: string, @Query() dto: DailyDto) {
    return this.service.dayEntries(userId, dto.date);
  }

  @Get('nutrition/daily')
  @ApiOperation({
    summary: 'Sum logged nutrients for a local day and return current targets.',
    description:
      'Uses your saved timezone (UTC fallback). Missing nutrient amounts contribute zero; unset targets stay null.',
  })
  @ApiOkResponse({ type: DailyResultDto })
  daily(@CurrentUser() userId: string, @Query() dto: DailyDto) {
    return this.service.daily(userId, dto.date);
  }
}
