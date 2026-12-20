import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AboutUsService } from './about-us.service';
import {
  AboutUsQueryDto,
  SaveAboutUsDto,
} from './dto/save-about-us.dto';

@Controller('about-us')
export class AboutUsController {
  constructor(
    private readonly aboutUsService: AboutUsService,
  ) {}

  @Get('by-module/:moduleSlug')
  findByModuleSlug(
    @Param('moduleSlug') moduleSlug: string,
    @Query() query: AboutUsQueryDto,
  ) {
    return this.aboutUsService.findByModuleSlug(
      moduleSlug,
      query.lang,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('by-module/:moduleSlug')
  @HttpCode(HttpStatus.OK)
  saveByModuleSlug(
    @Param('moduleSlug') moduleSlug: string,
    @Body() dto: SaveAboutUsDto,
  ) {
    return this.aboutUsService.saveByModuleSlug(
      moduleSlug,
      dto,
    );
  }
}
