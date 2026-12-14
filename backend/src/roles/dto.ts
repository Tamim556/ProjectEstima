import { ArrayUnique, IsArray, IsString } from 'class-validator';

export class RolePermissionsDto {
  @IsArray() @ArrayUnique() @IsString({ each: true }) permissions: string[];
}
