import { SetMetadata } from '@nestjs/common';
import { EUserRole } from '../../entities/enum.entity';
import { ENV_VARS } from '../../../constants/env.constants';

export const ROLES_KEY = process.env[ENV_VARS.ROLES_KEY] ?? 'roles';
export const Roles = (...roles: EUserRole[]) => SetMetadata(ROLES_KEY, roles);
