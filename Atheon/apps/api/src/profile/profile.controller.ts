import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentSessionId, CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { ProfileService } from './profile.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { DeleteAccountDto } from './dto/delete-account.dto.js';

@ApiTags('Profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  getProfile(@CurrentUser() userId: string) {
    return this.profileService.getProfile(userId);
  }

  @Get('export')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Export the signed-in account’s stored profile and fitness records' })
  exportAccount(@CurrentUser() userId: string) {
    return this.profileService.exportAccount(userId);
  }

  @Put()
  @ApiOperation({ summary: 'Create or update the authenticated user profile' })
  updateProfile(
    @CurrentUser() userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.profileService.updateProfile(userId, dto);
  }

  @Delete('account')
  @ApiOperation({ summary: 'Permanently delete the confirmed authenticated account' })
  deleteAccount(@CurrentUser() userId: string, @CurrentSessionId() sessionId: string | undefined, @Body() dto: DeleteAccountDto) {
    return this.profileService.deleteAccount(userId, sessionId, dto.confirmation);
  }
}