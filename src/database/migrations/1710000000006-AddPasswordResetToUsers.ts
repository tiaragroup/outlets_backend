import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordResetToUsers1710000000006 implements MigrationInterface {
  name = 'AddPasswordResetToUsers1710000000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN reset_password_token VARCHAR(64) NULL,
        ADD COLUMN reset_password_expires_at TIMESTAMPTZ NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN reset_password_token,
        DROP COLUMN reset_password_expires_at
    `);
  }
}
