import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export enum AboutLanguage {
  EN = 'en',
  AR = 'ar',
}

export enum AboutButtonTarget {
  MENU = 'menu',
  CONTACT = 'contact',
}

export class AboutSectionTextDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  description: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageAlt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  buttonLabel?: string;
}

export class AboutTranslationsDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => AboutSectionTextDto)
  en: AboutSectionTextDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AboutSectionTextDto)
  ar?: AboutSectionTextDto;
}

export class AboutSectionDto {
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  key: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  image?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  mobileImage?: string;

  @IsOptional()
  @IsEnum(AboutButtonTarget)
  buttonTarget?: AboutButtonTarget;

  @IsDefined()
  @ValidateNested()
  @Type(() => AboutTranslationsDto)
  translations: AboutTranslationsDto;
}

export class SaveAboutUsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => AboutSectionDto)
  sections: AboutSectionDto[];
}

export class AboutUsQueryDto {
  @IsOptional()
  @IsEnum(AboutLanguage)
  lang?: AboutLanguage;
}