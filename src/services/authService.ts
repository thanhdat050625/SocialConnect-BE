import { UserService } from './userService';
import { CreateUserDto } from '../dtos/userDTO';
import { Injectable, UseInterceptors, ClassSerializerInterceptor } from '@nestjs/common';

@Injectable()
@UseInterceptors(ClassSerializerInterceptor)
export class AuthService {
    constructor (private readonly userService: UserService) {}

    async register(payload: CreateUserDto) {
        const newUser = await this.userService.createUser(payload);

        const { passwordHash, ...userWithoutPassword } = newUser;

        return userWithoutPassword;
    }
}