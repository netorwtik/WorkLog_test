import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("Переменная окружения DATABASE_URL не задана");
}

export const pool = new Pool({ connectionString: databaseUrl });

export async function initializeDatabase(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS work_types (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS work_log_entries (
      id SERIAL PRIMARY KEY,
      work_date DATE NOT NULL,
      work_type_id INTEGER NOT NULL REFERENCES work_types(id),
      volume NUMERIC(12, 3) NOT NULL CHECK (volume > 0),
      unit VARCHAR(20) NOT NULL,
      performer VARCHAR(160) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_work_log_entries_date
      ON work_log_entries(work_date);
  `);

  await pool.query(
    `INSERT INTO work_types (name)
     VALUES ($1), ($2), ($3), ($4), ($5)
     ON CONFLICT (name) DO NOTHING`,
    [
      "Кладка перегородок",
      "Монтаж опалубки",
      "Армирование",
      "Бетонирование",
      "Монтаж инженерных сетей"
    ]
  );
}

