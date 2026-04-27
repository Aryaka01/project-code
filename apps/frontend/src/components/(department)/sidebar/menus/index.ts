import { getDefaultDepartmentMenus } from './default';
import { getRole7DepartmentMenus } from './role7';
import { getRole33DepartmentMenus } from './role33';
import { getRole222DepartmentMenus } from './role222';
import { getRole236DepartmentMenus } from './role236';
import { getRole237DepartmentMenus } from './role237';
import { DepartmentSidebarMenuItem } from './types';

export const getDepartmentMenuByRole = (roleId?: number): DepartmentSidebarMenuItem[] => {
  if (roleId === 7) return getRole7DepartmentMenus();
  if (roleId === 33) return getRole33DepartmentMenus();
  if (roleId === 222) return getRole222DepartmentMenus();
  if (roleId === 236) return getRole236DepartmentMenus();
  if (roleId === 237) return getRole237DepartmentMenus();
  return getDefaultDepartmentMenus();
};

export type { DepartmentSidebarMenuItem, DepartmentSidebarChildItem, DepartmentSidebarIconKey } from './types';

