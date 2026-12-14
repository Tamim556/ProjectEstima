import { IsString, Length } from 'class-validator';

export class NameDto {
  @IsString() @Length(1, 80) name: string;
}
