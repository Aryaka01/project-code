import { Controller, Post, Patch, Get, Body, Param, Req } from '@nestjs/common';
import { RolePermissionService } from './role-permission.service';
import { CreateRolePermissionDto } from './dto/create-role-permission.dto';
import { UpdateRolePermissionDto } from './dto/update-role-permission.dto';

@Controller('role-permissions')
export class RolePermissionController {
  constructor(private readonly service: RolePermissionService) {}

  @Post()
  create(@Body() dto: CreateRolePermissionDto, @Req() req: any) {
    return this.service.create(dto, BigInt(req.user.id));
  }

  @Patch(':id')
  update(@Param('id') id: number, @Body() dto: UpdateRolePermissionDto) {
    return this.service.update(id, dto);
  }

  @Get('by-role/:roleId')
  findByRole(@Param('roleId') roleId: number) {
    return this.service.findByRole(Number(roleId));
  }
}
