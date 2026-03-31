import { IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export class LoginDto {
  @ValidateIf((o) => !o.username)
  @IsString()
  @IsNotEmpty({ message: 'usernameOrEmail is required when username is empty' })
  usernameOrEmail?: string;

  @ValidateIf((o) => !o.usernameOrEmail)
  @IsString()
  @IsNotEmpty({ message: 'username is required when usernameOrEmail is empty' })
  username?: string;

  @IsString()
  @IsNotEmpty({ message: 'password cannot be empty' })
  password: string;
}
