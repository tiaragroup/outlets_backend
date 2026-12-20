import { MigrationInterface, QueryRunner } from 'typeorm';

// Frozen copy: later edits to permissions.ts must not change what this seeds.
const VIEW = [
  'menu-categories.view',
  'menu-items.view',
  'menu-addons.view',
  'modules.view',
  'sliders.view',
  'hero-sections.view',
  'why-choose-us.view',
  'story-sections.view',
  'about-us.view',
  'promotions.view',
  'galleries.view',
  'legal-contents.view',
  'outlet-contacts.view',
  'global-locations.view',
  'social-links.view',
];
const EDITOR = [
  'menu-categories.view',
  'menu-categories.create',
  'menu-categories.edit',
  'menu-items.view',
  'menu-items.create',
  'menu-items.edit',
  'menu-addons.view',
  'menu-addons.create',
  'menu-addons.edit',
  'modules.view',
  'modules.create',
  'modules.edit',
  'sliders.view',
  'sliders.create',
  'sliders.edit',
  'hero-sections.view',
  'hero-sections.create',
  'hero-sections.edit',
  'why-choose-us.view',
  'why-choose-us.create',
  'why-choose-us.edit',
  'story-sections.view',
  'story-sections.create',
  'story-sections.edit',
  'about-us.view',
  'about-us.edit',
  'promotions.view',
  'promotions.create',
  'promotions.edit',
  'galleries.view',
  'galleries.create',
  'galleries.edit',
  'legal-contents.view',
  'legal-contents.create',
  'legal-contents.edit',
  'outlet-contacts.view',
  'outlet-contacts.create',
  'outlet-contacts.edit',
  'global-locations.view',
  'global-locations.create',
  'global-locations.edit',
  'social-links.view',
  'social-links.create',
  'social-links.edit',
];

export class CreateRoles1797761502000 implements MigrationInterface {
  name = 'CreateRoles1797761502000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE roles (key varchar(50) PRIMARY KEY, name varchar(100) NOT NULL, permissions jsonb NOT NULL DEFAULT '[]'::jsonb)`,
    );
    for (const [key, name, permissions] of [
      ['admin', 'Admin', ['*']],
      ['user', 'User', VIEW],
      ['viewer', 'Viewer', VIEW],
      ['editor', 'Editor', EDITOR],
    ] as [string, string, string[]][]) {
      await queryRunner.query(
        'INSERT INTO roles (key, name, permissions) VALUES ($1, $2, $3::jsonb)',
        [key, name, JSON.stringify(permissions)],
      );
    }
    await queryRunner.query(
      `INSERT INTO roles (key, name) SELECT DISTINCT role, role FROM users ON CONFLICT DO NOTHING`,
    );
    await queryRunner.query(
      `ALTER TABLE users ADD CONSTRAINT fk_users_role FOREIGN KEY (role) REFERENCES roles(key)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE users DROP CONSTRAINT fk_users_role');
    await queryRunner.query('DROP TABLE roles');
  }
}
