import { Module } from '@nestjs/common';
// import { RolePermissionModule } from './role-permissions/role-permission.module';
import { RolePermissionModule } from './role-permission/role-permission.module'

@Module({
  imports: [RolePermissionModule],
})
export class UserManagementModule {}