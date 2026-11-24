import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserRole } from '../users/entities/user.entity';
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
    @Req() req: { user: { role: string } },
  ) {
    if (req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only admins can update About Us',
      );
    }

    return this.aboutUsService.saveByModuleSlug(
      moduleSlug,
      dto,
    );
  }
}