import { SetMetadata } from '@nestjs/common';
import { EUserRole } from 'src/core/entities/enum';

export const ROLES_KEY = process.env.ROLES_KEY;
export const Roles = (...roles: EUserRole[]) => SetMetadata(ROLES_KEY, roles);