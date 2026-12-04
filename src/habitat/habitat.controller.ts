import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseIntPipe,
  Delete,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { HabitatService } from './habitat.service';
import { CreateHabitatDto } from './dto/create-habitat.dto';
import { UpdateHabitatDto } from './dto/update-habitat.dto';
import { SetActiveProfileDto } from './dto/set-active-profile.dto';
import { HabitatResponseDto } from './dto/habitat-response.dto';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { Request } from 'express';

interface UserRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

@ApiTags('habitat')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid JWT' })
@Controller('habitat')
@UseGuards(JwtGuard)
export class HabitatController {
  constructor(private readonly habitatService: HabitatService) {}

  @Post()
  create(@Req() req: UserRequest, @Body() createHabitatDto: CreateHabitatDto) {
    return this.habitatService.create({
      ...createHabitatDto,
      userId: req.user.userId,
    });
  }

  @Get()
  @ApiOkResponse({ type: [HabitatResponseDto] })
  findAll(@Req() req: UserRequest) {
    return this.habitatService.findAll(req.user.userId);
  }

  @Get(':id')
  @ApiOkResponse({ type: HabitatResponseDto })
  findOne(@Req() req: UserRequest, @Param('id') id: string) {
    return this.habitatService.findOne(+id, req.user.userId);
  }

  @Patch(':id/active-profile')
  @ApiOperation({
    summary: 'Set or clear the active environment profile of a habitat',
    description:
      'profileId must be one of your non-deleted environment profiles. Send null to clear it, after which effectiveRanges fall back to the system defaults.',
  })
  @ApiOkResponse({ type: HabitatResponseDto })
  @ApiBadRequestResponse({
    description: 'Non-numeric id, or profileId missing / not an integer',
  })
  @ApiNotFoundResponse({
    description:
      'Habitat not found or not owned by the user, or profile not found, deleted or owned by another user',
  })
  setActiveProfile(
    @Req() req: UserRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetActiveProfileDto,
  ) {
    return this.habitatService.setActiveProfile(
      id,
      req.user.userId,
      dto.profileId,
    );
  }

  @Patch(':id')
  update(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() updateHabitatDto: UpdateHabitatDto,
  ) {
    return this.habitatService.update(+id, req.user.userId, updateHabitatDto);
  }

  @Delete(':id')
  remove(@Req() req: UserRequest, @Param('id') id: string) {
    return this.habitatService.remove(+id, req.user.userId);
  }
}
