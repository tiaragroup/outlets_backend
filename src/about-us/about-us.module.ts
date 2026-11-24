import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutletModule } from '../menu/entities/module.entity';
import { ModuleAboutUs } from './entities/module-about-us.entity';
import { AboutUsController } from './about-us.controller';
import { AboutUsService } from './about-us.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ModuleAboutUs,
      OutletModule,
    ]),
  ],
  controllers: [AboutUsController],
  providers: [AboutUsService],
})
export class AboutUsModule {}