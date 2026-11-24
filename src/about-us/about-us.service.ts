import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OutletModule } from '../menu/entities/module.entity';
import { ModuleAboutUs } from './entities/module-about-us.entity';
import {
  AboutLanguage,
  SaveAboutUsDto,
} from './dto/save-about-us.dto';

@Injectable()
export class AboutUsService {
  constructor(
    @InjectRepository(ModuleAboutUs)
    private readonly aboutRepository: Repository<ModuleAboutUs>,

    @InjectRepository(OutletModule)
    private readonly moduleRepository: Repository<OutletModule>,
  ) {}

  private async resolveModule(moduleSlug: string) {
    const module = await this.moduleRepository.findOne({
      where: {
        slug: moduleSlug,
        isActive: true,
      },
    });

    if (!module) {
      throw new NotFoundException('Active module not found');
    }

    return module;
  }

  async findByModuleSlug(
    moduleSlug: string,
    lang?: AboutLanguage,
  ) {
    const module = await this.resolveModule(moduleSlug);

    const page = await this.aboutRepository.findOne({
      where: { moduleId: module.id },
    });

    if (!page) {
      throw new NotFoundException(
        'About Us has not been created for this module',
      );
    }

    const sections = page.sections.map((section) => {
      if (!lang) {
        return section;
      }

      const text =
        section.translations[lang] ??
        section.translations.en;

      return {
        key: section.key,
        image: section.image ?? null,
        mobileImage: section.mobileImage ?? null,
        buttonTarget: section.buttonTarget ?? null,
        title: text.title,
        description: text.description,
        imageAlt: text.imageAlt ?? '',
        buttonLabel: text.buttonLabel ?? '',
      };
    });

    return {
      id: page.id,
      moduleId: module.id,
      moduleSlug: module.slug,
      sections,
      createdAt: page.createdAt,
      updatedAt: page.updatedAt,
    };
  }

  async saveByModuleSlug(
    moduleSlug: string,
    dto: SaveAboutUsDto,
  ) {
    const keys = dto.sections.map((section) => section.key);

    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException(
        'Section keys must be unique within the About page',
      );
    }

    for (const section of dto.sections) {
      if (!section.buttonTarget) {
        continue;
      }

      const texts = [
        section.translations.en,
        section.translations.ar,
      ];

      if (
        texts.some(
          (text) => text && !text.buttonLabel?.trim(),
        )
      ) {
        throw new BadRequestException(
          `Section "${section.key}" requires a buttonLabel for each supplied language`,
        );
      }
    }

    const module = await this.resolveModule(moduleSlug);

    await this.aboutRepository.upsert(
      {
        moduleId: module.id,
        sections: dto.sections,
      },
      ['moduleId'],
    );

    return this.findByModuleSlug(moduleSlug);
  }
}