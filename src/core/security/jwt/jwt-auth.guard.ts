import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { EUserRole } from '../../entities/enum.entity';
import { TokenBlacklistEntity } from '../../entities/token-black-list.entity';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const rawAuthHeader =
      (request.headers.authorization as string | undefined) ??
      (request.headers['x-access-token'] as string | undefined);
    const token = this.extractToken(rawAuthHeader);

    if (!token) {
      throw new UnauthorizedException('Token does not exist');
    }

    const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
    const isBlacklisted = await blacklistRepo.findOne({ where: { token } });
    if (isBlacklisted) {
      throw new UnauthorizedException('Token has been logged out or expired');
    }

    try {
      // Verify with JwtModule config so sign/verify always use the same secret.
      const payload = await this.jwtService.verifyAsync(token);
      request.user = payload;
    } catch {
      throw new UnauthorizedException('Token is invalid or expired');
    }

    return true;
  }

  private extractToken(rawAuthHeader?: string): string | null {
    if (!rawAuthHeader) {
      return null;
    }

    const value = rawAuthHeader.trim();
    if (!value) {
      return null;
    }

    if (value.toLowerCase().startsWith('bearer ')) {
      return value.slice(7).trim().replace(/^"|"$/g, '');
    }

    return value.replace(/^"|"$/g, '');
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<EUserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      throw new UnauthorizedException('User context not found');
    }

    const hasPermission = requiredRoles.includes(user.role);
    if (!hasPermission) {
      throw new ForbiddenException(
        'You do not have permission to perform this action',
      );
    }

    return true;
  }
}
