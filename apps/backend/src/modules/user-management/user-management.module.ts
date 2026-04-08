import { Module } from '@nestjs/common';
// import { RolePermissionModule } from './role-permissions/role-permission.module';
import { RolePermissionModule } from './role-permission/role-permission.module'
import {RolesModule} from './roles/roles.module';

@Module({
  imports: [RolePermissionModule,RolesModule],
})
export class UserManagementModule {}