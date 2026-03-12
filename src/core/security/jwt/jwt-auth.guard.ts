import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { TokenBlacklistEntity } from '../../entities/token-black-list.entity';
import { ROLES_KEY } from './roles.decorator';
import { EUserRole } from '../../entities/enum.entity';
import { ENV_VARS } from '../../../constants/env.constants';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = request.headers.authorization?.split(' ')[1];

    if (!token) {
      throw new UnauthorizedException('Token không tồn tại!');
    }

    const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
    const isBlacklisted = await blacklistRepo.findOne({ where: { token } });
    if (isBlacklisted) {
      throw new UnauthorizedException('Token đã đăng xuất hoặc hết hiệu lực!');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env[ENV_VARS.JWT_SECRET],
      });
      request.user = payload;
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn!');
    }

    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<EUserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy thông tin người dùng!');
    }

    const hasPermission = requiredRoles.includes(user.role);
    if (!hasPermission) {
      throw new ForbiddenException('Bạn không có quyền thực hiện hành động này!');
    }

    return true;
  }
}
