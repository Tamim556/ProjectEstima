import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PASSWORD_RULE = /^.{4,128}$/;
export const PASSWORD_MESSAGE = 'password needs at least 4 characters';

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MinLength(1) @MaxLength(128) password: string;
}

export class ForgotPasswordDto {
  @IsEmail() email: string;
}

export class ResetPasswordDto {
  @IsString() @MaxLength(200) token: string;
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE }) password: string;
}
