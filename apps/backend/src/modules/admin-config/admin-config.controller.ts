import {
  Body,
  Controller,
  Get,
  ParseIntPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { SkipResourceCheck } from '../../common/skip-resource-check.decorator';
import { AdminConfigService, AuthUser } from './admin-config.service';
import { SaveUserPreferencesDto } from './dto/save-user-preferences.dto';

type AuthRequest = {
  user: AuthUser;
};

@Controller('admin/config')
@SkipResourceCheck()
export class AdminConfigController {
  constructor(private readonly adminConfigService: AdminConfigService) {}

  @Get('roles')
  getRoles(@Request() req: AuthRequest) {
    return this.adminConfigService.getTenantRoles(req.user);
  }

  @Get('services')
  getServices(
    @Request() req: AuthRequest,
    @Query('roleId', ParseIntPipe) roleId: number,
  ) {
    return this.adminConfigService.getServicesForRole(req.user, roleId);
  }

  @Get('fields')
  getFields(
    @Request() req: AuthRequest,
    @Query('serviceId') serviceId: string,
    @Query('formId') formId?: string,
  ) {
    return this.adminConfigService.getFieldsForService(
      req.user,
      serviceId,
      formId ? Number(formId) : 1,
    );
  }

  @Get('preferences')
  getPreferences(
    @Request() req: AuthRequest,
    @Query('roleId', ParseIntPipe) roleId: number,
    @Query('serviceId') serviceId: string,
  ) {
    return this.adminConfigService.getPreferencesForRoleService(
      req.user,
      roleId,
      serviceId,
    );
  }

  @Post('preferences')
  savePreferences(
    @Request() req: AuthRequest,
    @Body() dto: SaveUserPreferencesDto,
  ) {
    return this.adminConfigService.savePreferences(req.user, dto);
  }
}
