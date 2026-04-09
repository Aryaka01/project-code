import { Module } from '@nestjs/common';
// import { RolePermissionModule } from './role-permissions/role-permission.module';
import { RolePermissionModule } from './role-permission/role-permission.module'
import {RolesModule} from './roles/roles.module';
import { PermissionModule } from './permission/permission.module';
import { UserRoleAssignmentModule } from './userRoleAssignment/user-role-assignment.module';
import { UserModule } from 'src/modules/user-management/user/user.module';

@Module({
  imports: [
    RolePermissionModule,
    RolesModule,
    PermissionModule,
    UserRoleAssignmentModule,
    UserModule,
  ],
  controllers: [],
  providers: [],
  exports: [],
})


export class UserManagementModule {}