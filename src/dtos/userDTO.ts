import { IsString, IsOptional, IsUrl, IsEmail, MinLength, IsNotEmpty } from 'class-validator';
import { UserEntity } from '../entities/user';

export class LoginDto {
	@IsString()
	@IsNotEmpty({ message: 'Tên đăng nhập hoặc email không được để trống' })
	usernameOrEmail: string;

	@IsString()
	@IsNotEmpty({ message: 'Mật khẩu không được để trống' })
	password: string;
}

export class CreateUserDto {

    @IsEmail({}, { message: 'Email không đúng định dạng' })
	@IsNotEmpty({ message: 'Email không được để trống' })
    email: string;

    @IsString()
	@IsNotEmpty({ message: 'Mật khẩu không được để trống' })
	@MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
	password: string; 

    @IsOptional()
	@IsString()
	displayName: string;

	@IsString()
	@IsNotEmpty({ message: 'Tên người dùng không được để trống' })
	username: string;

	@IsOptional()	
	@IsUrl()
	avatarUrl?: string;

	
}

export class UpdateUserDto {
	@IsOptional()
	@IsString()
	displayName?: string;

	@IsOptional()
	@IsString()
	username?: string;

	@IsOptional()
	@IsUrl()
	avatarUrl?: string;
}

export class UserDto {
	displayName: string;
	username: string;
	avatarUrl?: string | null;

	static fromEntity(e: UserEntity): UserDto {
		const dto = new UserDto();
		dto.displayName = e.displayName ?? "";
		dto.username = e.username;
		dto.avatarUrl = e.avatarUrl;
		return dto;
	}
}

