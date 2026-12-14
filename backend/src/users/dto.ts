import { RoleName } from '@prisma/client';
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';
import { PASSWORD_MESSAGE, PASSWORD_RULE } from '../auth/dto';

export class CreateUserDto {
  @IsEmail() email: string;
  @IsString() @Length(2, 100) name: string;
  @IsEnum(RoleName) role: RoleName;
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE }) password: string;
  @IsOptional() @IsUUID() developerId?: string;
}

export class UpdateUserDto {
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @Length(2, 100) name?: string;
  @IsOptional() @IsEnum(RoleName) role?: RoleName;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE }) password?: string;
  /** Null removes the link to a developer profile. */
  @IsOptional() @IsUUID() developerId?: string | null;
}
