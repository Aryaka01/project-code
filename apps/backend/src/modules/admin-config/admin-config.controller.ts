import {
  BadRequestException,
  Body,
  Controller,
  Get,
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
  getServices(@Request() req: AuthRequest) {
    return this.adminConfigService.getServicesForTenant(req.user);
  }

  @Get('roles/by-service')
  getRolesByService(
    @Request() req: AuthRequest,
    @Query('serviceId') serviceId: string,
  ) {
    if (!serviceId?.trim()) {
      throw new BadRequestException('serviceId is required');
    }

    return this.adminConfigService.getRolesForService(req.user, serviceId);
  }

  @Get('users')
  getUsers(@Request() req: AuthRequest, @Query('roleId') roleId?: string) {
    const parsedRoleId = Number(roleId);
    if (!Number.isInteger(parsedRoleId) || parsedRoleId <= 0) {
      throw new BadRequestException('roleId is required');
    }

    return this.adminConfigService.getUsersForRole(req.user, parsedRoleId);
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
    @Query('roleId') roleId: string,
    @Query('serviceId') serviceId: string,
    @Query('userId') userId?: string,
  ) {
    const parsedRoleId = Number(roleId);
    if (!Number.isInteger(parsedRoleId) || parsedRoleId <= 0) {
      throw new BadRequestException('roleId is required');
    }

    return this.adminConfigService.getPreferencesForRoleService(
      req.user,
      parsedRoleId,
      serviceId,
      userId,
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
