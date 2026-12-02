import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRelations1796021804122 implements MigrationInterface {
  name = 'CreateRelations1796021804122';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "manufacturers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, "country" character varying(100) NOT NULL, CONSTRAINT "UQ_379a6015606c983f18c0b03e9e2" UNIQUE ("name"), CONSTRAINT "PK_138520de32c379a48e703441975" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "medicines" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(150) NOT NULL, "price" numeric(10,2) NOT NULL, "dosageMg" integer NOT NULL, "isPrescriptionRequired" boolean NOT NULL DEFAULT false, "expirationDate" date NOT NULL, "manufacturer_id" uuid, CONSTRAINT "PK_77b93851766f7ab93f71f44b18b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "medicines" ADD CONSTRAINT "FK_00e4d4f4e66cf8b6ac6ada8dec6" FOREIGN KEY ("manufacturer_id") REFERENCES "manufacturers"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "medicines" DROP CONSTRAINT "FK_00e4d4f4e66cf8b6ac6ada8dec6"`,
    );
    await queryRunner.query(`DROP TABLE "medicines"`);
    await queryRunner.query(`DROP TABLE "manufacturers"`);
  }
}
