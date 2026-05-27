import path from "node:path";

import { migrate } from "drizzle-orm/libsql/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { sql } from "drizzle-orm";

import { db } from "@/lib";

const migrationsFolder = path.join(process.cwd(), "drizzle");
const migrationsTable = "__drizzle_migrations";
const migrationState = globalThis as typeof globalThis & {
    selfsendMigrationPromise?: Promise<void>;
};

async function tableExists(name: string) {
    const rows = await db.all<{ name: string }>(
        sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ${name}`,
    );

    return rows.length > 0;
}

async function baselineExistingDatabase() {
    const hasLedger = await tableExists(migrationsTable);
    const hasSchema = await tableExists("user");

    if (hasLedger || !hasSchema) return;

    const migrations = readMigrationFiles({ migrationsFolder, migrationsTable });

    await db.run(sql`
        CREATE TABLE IF NOT EXISTS ${sql.identifier(migrationsTable)} (
            id SERIAL PRIMARY KEY,
            hash text NOT NULL,
            created_at numeric
        )
    `);

    for (const migration of migrations) {
        await db.run(sql`
            INSERT INTO ${sql.identifier(migrationsTable)} ("hash", "created_at")
            VALUES (${migration.hash}, ${migration.folderMillis})
        `);
    }
}

export function runStartupMigrations() {
    migrationState.selfsendMigrationPromise ??= (async () => {
        await baselineExistingDatabase();
        await migrate(db, { migrationsFolder, migrationsTable });
    })();

    return migrationState.selfsendMigrationPromise;
}
