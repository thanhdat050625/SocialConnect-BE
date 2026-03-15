import { IsNotEmpty, IsString, IsUUID, MinLength } from 'class-validator';

export class ResetPasswordDto {
    @IsString()
    @IsNotEmpty({ message: 'reset token cannot be empty' })
    @IsUUID('4', { message: 'reset token must be a valid UUID' })
    resetToken: string;

    @IsString()
    @IsNotEmpty({ message: 'new password cannot be empty' })
    @MinLength(8, { message: 'new password must be at least 8 characters' })
    newPassword: string;

    @IsString()
    @IsNotEmpty({ message: 'confirm password cannot be empty' })
    confirmPassword: string;
}