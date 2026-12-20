import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PERMISSIONS } from '../permissions';

export class SaveRoleDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(PERMISSIONS.length)
  @IsIn(PERMISSIONS, { each: true })
  permissions: string[];
}

export class CreateRoleDto extends SaveRoleDto {
  @IsString()
  @MaxLength(50)
  @Matches(/^[a-z][a-z0-9-]*$/)
  key: string;
}

export class AssignRoleDto {
  @IsString()
  @MaxLength(50)
  @Matches(/^[a-z][a-z0-9-]*$/)
  role: string;
}
