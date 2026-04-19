import { Controller, Get, Post, Body, Param, UseGuards, ParseIntPipe } from '@nestjs/common';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { SkipResourceCheck } from '../../common/skip-resource-check.decorator';
import { WfeTrackingService } from './wfe-tracking.service';
import { StartWorkflowDto, ExecuteActionDto } from './dto/execute-action.dto';

@SkipResourceCheck()
@UseGuards(JwtGuard)
@Controller('workflow-engine/tracking')
export class WfeTrackingController {
  constructor(private readonly service: WfeTrackingService) {}

  @Post('start')
  start(@Body() dto: StartWorkflowDto) {
    return this.service.startWorkflow(dto);
  }

  @Post('action')
  action(@Body() dto: ExecuteActionDto) {
    return this.service.executeAction(dto);
  }

  @Get('app/:appId/history')
  history(@Param('appId', ParseIntPipe) appId: number) {
    return this.service.getHistory(appId);
  }

  @Get('app/:appId/current')
  current(@Param('appId', ParseIntPipe) appId: number) {
    return this.service.getCurrent(appId);
  }
}
