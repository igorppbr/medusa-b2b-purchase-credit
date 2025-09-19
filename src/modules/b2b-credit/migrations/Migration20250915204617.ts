import { Migration } from "@mikro-orm/migrations"

export class Migration202509151059 extends Migration {
    async up(): Promise<void> {
        this.addSql(`
            create table if not exists "company_credit_history" (
                "id" text not null,
                "company_id" text not null,
                "balance" integer not null default 0,
                "description" text null,
                "created_at" timestamptz not null default now(),
                "updated_at" timestamptz not null default now(),
                "deleted_at" timestamptz null,
                constraint "company_credit_history_pkey" primary key ("id"),
                constraint "company_credit_history_company_id_fkey" foreign key ("company_id") references "company" ("id") on delete cascade
            );
        `);
    }

    async down(): Promise<void> {
        this.addSql('drop table if exists "company_credit_history" cascade;');
    }
}
