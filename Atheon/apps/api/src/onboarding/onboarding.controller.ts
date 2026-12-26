import { Body, Controller, Get, Patch, Put, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  PatchSettingsDto,
  PatchTargetsDto,
  SaveOnboardingDto,
} from './onboarding.dto.js';
import { OnboardingService } from './onboarding.service.js';

const fresh = {
  completed: false,
  goal: null,
  settings: {
    unitSystem: 'METRIC',
    dietaryPreferences: [],
    allergies: [],
    availableEquipment: [],
    timezone: null,
  },
  targets: null,
};
const saved = {
  completed: true,
  goal: 'maintenance',
  settings: { ...fresh.settings, timezone: 'Asia/Kolkata' },
  targets: {
    kcal: 2200,
    p: 120,
    c: 260,
    f: 75,
    stepGoal: 8000,
    waterGoalL: 2.5,
  },
};

@ApiTags('Onboarding')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Get()
  @ApiOkResponse({
    content: {
      'application/json': {
        examples: { newUser: { value: fresh }, completed: { value: saved } },
      },
    },
  })
  get(@CurrentUser() userId: string) {
    return this.onboarding.get(userId);
  }

  @Put()
  @ApiOperation({
    summary: 'Atomically save settings, targets and onboarding goal',
  })
  @ApiOkResponse({ schema: { example: saved } })
  save(@CurrentUser() userId: string, @Body() body: SaveOnboardingDto) {
    return this.onboarding.save(userId, body);
  }

  @Patch('settings')
  @ApiOperation({
    summary: 'Update supplied settings only; arrays replace existing lists',
  })
  patchSettings(@CurrentUser() userId: string, @Body() body: PatchSettingsDto) {
    return this.onboarding.patchSettings(userId, body);
  }

  @Patch('targets')
  @ApiOperation({
    summary:
      'Update supplied targets only; targets read as null until all six are present',
  })
  patchTargets(@CurrentUser() userId: string, @Body() body: PatchTargetsDto) {
    return this.onboarding.patchTargets(userId, body);
  }
}
