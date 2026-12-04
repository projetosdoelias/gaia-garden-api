import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { CreateEnvironmentProfileDto } from './dto/create-environment-profile.dto';
import {
  EnvironmentProfileDeletedResponseDto,
  EnvironmentProfileResponseDto,
  MetricRangeResponseDto,
} from './dto/environment-profile-response.dto';
import { UNITS_NOTE } from './dto/metric-range.dto';
import { UpdateEnvironmentProfileDto } from './dto/update-environment-profile.dto';
import { EnvironmentProfilesService } from './environment-profiles.service';

interface UserRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

const NOT_FOUND = {
  description: 'Profile not found, deleted, or owned by another user',
};
const INVALID_BODY = {
  description:
    'Invalid body: name empty or longer than 60 chars, 0 or more than 3 ranges, a repeated metric, thresholds not strictly ascending (lowMin < idealMin < idealMax < highMax), or humidity outside 0-100',
};
const NAME_CONFLICT = {
  description: 'You already have a profile with this name',
};

@ApiTags('environment-profiles')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@Controller('environment-profiles')
@UseGuards(JwtGuard)
export class EnvironmentProfilesController {
  constructor(private readonly service: EnvironmentProfilesService) {}

  @Get()
  @ApiOperation({
    summary: 'List your environment profiles',
    description: 'Non-deleted profiles with their ranges, newest first.',
  })
  @ApiOkResponse({ type: [EnvironmentProfileResponseDto] })
  findAll(@Req() req: UserRequest) {
    return this.service.findAll(req.user.userId);
  }

  @Get('defaults')
  @ApiOperation({
    summary: 'Get the system default ranges',
    description: `Used for any metric a habitat's active profile does not define, or when no profile is active. ${UNITS_NOTE}`,
  })
  @ApiOkResponse({ type: [MetricRangeResponseDto] })
  getDefaults() {
    return this.service.getDefaults();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an environment profile' })
  @ApiOkResponse({ type: EnvironmentProfileResponseDto })
  @ApiBadRequestResponse({ description: 'Non-numeric id' })
  @ApiNotFoundResponse(NOT_FOUND)
  findOne(@Req() req: UserRequest, @Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id, req.user.userId);
  }

  @Post()
  @ApiOperation({
    summary: 'Create an environment profile',
    description: `Reusable target ranges (1 to 3 metrics) that habitats can activate. ${UNITS_NOTE}`,
  })
  @ApiCreatedResponse({ type: EnvironmentProfileResponseDto })
  @ApiBadRequestResponse(INVALID_BODY)
  @ApiConflictResponse(NAME_CONFLICT)
  create(@Req() req: UserRequest, @Body() dto: CreateEnvironmentProfileDto) {
    return this.service.create(req.user.userId, dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update an environment profile',
    description:
      'name and description are optional. If ranges is sent, it replaces all existing ranges in one transaction.',
  })
  @ApiOkResponse({ type: EnvironmentProfileResponseDto })
  @ApiBadRequestResponse(INVALID_BODY)
  @ApiNotFoundResponse(NOT_FOUND)
  @ApiConflictResponse(NAME_CONFLICT)
  update(
    @Req() req: UserRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEnvironmentProfileDto,
  ) {
    return this.service.update(id, req.user.userId, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete an environment profile (soft delete)',
    description:
      'Habitats using it as their active profile are reset to no active profile (defaults apply).',
  })
  @ApiOkResponse({ type: EnvironmentProfileDeletedResponseDto })
  @ApiBadRequestResponse({ description: 'Non-numeric id' })
  @ApiNotFoundResponse(NOT_FOUND)
  remove(@Req() req: UserRequest, @Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id, req.user.userId);
  }
}
