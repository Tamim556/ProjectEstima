import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';

const blankToNull = () => Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value));

export class CreateClientDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @Length(1, 120) name: string;
  @IsOptional() @blankToNull() @IsString() @MaxLength(120) contactPerson?: string | null;
  @IsOptional() @blankToNull() @IsEmail() @MaxLength(160) email?: string | null;
  @IsOptional() @blankToNull() @IsString() @MaxLength(40) phone?: string | null;
  @IsOptional() @blankToNull() @IsString() @MaxLength(500) notes?: string | null;
}

export class UpdateClientDto extends PartialType(CreateClientDto) {
  @IsOptional() @IsBoolean() isActive?: boolean;
}
