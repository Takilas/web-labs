import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStorageConditions1796021945394 implements MigrationInterface {
  name = 'AddStorageConditions1796021945394';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "storage_conditions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "temperatureMinC" integer NOT NULL, "temperatureMaxC" integer NOT NULL, "lightProtected" boolean NOT NULL DEFAULT false, "medicine_id" uuid, CONSTRAINT "REL_c60e2cae5a8542a4af6716488e" UNIQUE ("medicine_id"), CONSTRAINT "PK_98a635e781d87e57579c533fb0b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "storage_conditions" ADD CONSTRAINT "FK_c60e2cae5a8542a4af6716488ea" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "storage_conditions" DROP CONSTRAINT "FK_c60e2cae5a8542a4af6716488ea"`,
    );
    await queryRunner.query(`DROP TABLE "storage_conditions"`);
  }
}
