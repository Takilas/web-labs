import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddActiveSubstances1796021849047 implements MigrationInterface {
  name = 'AddActiveSubstances1796021849047';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "active_substances" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, CONSTRAINT "UQ_f38c0f50e11fbb699bf62da0907" UNIQUE ("name"), CONSTRAINT "PK_4580464e4cc1128ce013322ac19" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "medicine_active_substances" ("medicine_id" uuid NOT NULL, "active_substance_id" uuid NOT NULL, CONSTRAINT "PK_e97277c101f2674d581423f302c" PRIMARY KEY ("medicine_id", "active_substance_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d6b04cd58f2641adc9db1214dc" ON "medicine_active_substances"  ("medicine_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_998e431ed125c6ca68f63a1554" ON "medicine_active_substances"  ("active_substance_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "medicine_active_substances" ADD CONSTRAINT "FK_d6b04cd58f2641adc9db1214dc2" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "medicine_active_substances" ADD CONSTRAINT "FK_998e431ed125c6ca68f63a15545" FOREIGN KEY ("active_substance_id") REFERENCES "active_substances"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "medicine_active_substances" DROP CONSTRAINT "FK_998e431ed125c6ca68f63a15545"`,
    );
    await queryRunner.query(
      `ALTER TABLE "medicine_active_substances" DROP CONSTRAINT "FK_d6b04cd58f2641adc9db1214dc2"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_998e431ed125c6ca68f63a1554"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d6b04cd58f2641adc9db1214dc"`,
    );
    await queryRunner.query(`DROP TABLE "medicine_active_substances"`);
    await queryRunner.query(`DROP TABLE "active_substances"`);
  }
}
