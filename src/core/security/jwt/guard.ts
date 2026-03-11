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
import { TokenBlacklistEntity } from 'src/core/entities/token-black-list';
import { ROLES_KEY } from './decorator';
import { EUserRole } from 'src/core/entities/enum';

// Guard xác thực JWT tự custom (Không dùng passport)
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

    // 1. Kiểm tra Token có nằm trong blacklist (đã logout) hay không
    const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
    const isBlacklisted = await blacklistRepo.findOne({ where: { token } });
    
    if (isBlacklisted) {
      throw new UnauthorizedException('Token đã đăng xuất hoặc hết hiệu lực!');
    }

    // 2. Xác thực token
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET // Cần đảm bảo file .env đã có biến JWT_SECRET
      });
      // Gán payload vào request để RolesGuard hoặc Controller dùng tiếp
      request.user = payload; 
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn!');
    }

    return true;
  }
}

// Guard kiểm tra quyền hạn (Roles)
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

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