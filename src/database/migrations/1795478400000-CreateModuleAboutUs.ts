import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateModuleAboutUs1795478400000
  implements MigrationInterface
{
  name = 'CreateModuleAboutUs1795478400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE module_about_us (
        id SERIAL PRIMARY KEY,
        module_id INTEGER NOT NULL,
        sections JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

        CONSTRAINT uq_module_about_us_module
          UNIQUE (module_id),

        CONSTRAINT fk_module_about_us_module
          FOREIGN KEY (module_id)
          REFERENCES modules(id)
          ON DELETE CASCADE,

        CONSTRAINT chk_module_about_us_sections
          CHECK (jsonb_typeof(sections) = 'array')
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE module_about_us');
  }
}