import { IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class ResetPasswordDto {
    @IsString()
    @IsOptional()
    @IsUUID('4', { message: 'reset token must be a valid UUID' })
    resetToken?: string;

    @IsEmail({}, { message: 'email format is invalid' })
    @IsOptional()
    email?: string;

    @IsString()
    @IsNotEmpty({ message: 'new password cannot be empty' })
    @MinLength(6, { message: 'new password must be at least 6 characters' })
    newPassword: string;

    @IsString()
    @IsOptional()
    password?: string;
}
