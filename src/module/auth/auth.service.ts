import { UserService } from '../users/users.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { Injectable, UseInterceptors, ClassSerializerInterceptor, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { TokenBlacklistEntity } from '../../core/entities/token-black-list.entity';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { JwtPayload } from 'jsonwebtoken';
import { randomUUID } from 'crypto';

@Injectable()
@UseInterceptors(ClassSerializerInterceptor)
export class AuthService {
    constructor (private readonly userService: UserService,
        private readonly jwtService: JwtService,
        private readonly dataSource: DataSource,
    ) {}

    async login(payload: LoginDto) {
        const identifier = payload.usernameOrEmail ?? payload.username;
        if (!identifier) {
            throw new UnauthorizedException('Missing username or email');
        }

        const user = await this.userService.getUserForLogin(identifier);
        
        if (!user) {
            throw new UnauthorizedException('Tài khoản không tồn tại');
        }

        const isPasswordValid = await bcrypt.compare(payload.password, user.passwordHash);
        if (!isPasswordValid) {
            throw new UnauthorizedException('Sai mật khẩu');
        }

        const payloadJwt = { sub: user.id, username: user.username, role: user.role, jti: randomUUID() };
        const accessToken = await this.jwtService.signAsync(payloadJwt);
        
        // Decode to get exp
        const decoded = this.jwtService.decode(accessToken) as JwtPayload | null;
        const expiresIn =
          typeof decoded?.exp === 'number'
            ? decoded.exp - Math.floor(Date.now() / 1000)
            : 3600;

        return {
            accessToken: accessToken,
            tokenType: 'Bearer',
            expiresIn: expiresIn
        };
    }

    async logout(token: string) {
        const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
        const blacklistedToken = blacklistRepo.create({ token });
        await blacklistRepo.save(blacklistedToken);
        
        return { message: 'Đăng xuất thành công' };
    }

    async register(payload: CreateUserDto) {
        const newUser = await this.userService.createUser(payload);

        const { passwordHash, ...userWithoutPassword } = newUser;

        return userWithoutPassword;
    }

    async getMe(userId: string) {
        return this.userService.getMeProfileById(userId);
    }
}
