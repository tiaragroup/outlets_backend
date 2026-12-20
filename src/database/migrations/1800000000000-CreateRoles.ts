import { MigrationInterface, QueryRunner } from 'typeorm';
import { RESOURCES, PERMISSIONS } from '../../users/permissions';

export class CreateRoles1800000000000 implements MigrationInterface {
  name = 'CreateRoles1800000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE roles (key varchar(50) PRIMARY KEY, name varchar(100) NOT NULL, permissions jsonb NOT NULL DEFAULT '[]'::jsonb)`,
    );
    const view = RESOURCES.map((resource) => `${resource.key}.view`);
    const editor = PERMISSIONS.filter(
      (permission) => !permission.endsWith('.delete'),
    );
    for (const [key, name, permissions] of [
      ['admin', 'Admin', ['*']],
      ['user', 'User', view],
      ['viewer', 'Viewer', view],
      ['editor', 'Editor', editor],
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
