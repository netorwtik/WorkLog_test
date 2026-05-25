import "dotenv/config";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { initializeDatabase, pool } from "./db.js";
import { entrySchema, listQuerySchema } from "./validation.js";

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok" });
  } catch (error) {
    next(error);
  }
});

app.get("/api/work-types", async (_request, response, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name FROM work_types ORDER BY name ASC"
    );
    response.json(result.rows);
  } catch (error) {
    next(error);
  }
});

app.get("/api/entries", async (request, response, next) => {
  try {
    const query = listQuerySchema.parse(request.query);
    const parameters: string[] = [];
    const whereClause = query.date
      ? "WHERE entries.work_date = $1::date"
      : "";

    if (query.date) {
      parameters.push(query.date);
    }

    const result = await pool.query(
      `SELECT entries.id,
              TO_CHAR(entries.work_date, 'YYYY-MM-DD') AS date,
              entries.work_type_id AS "workTypeId",
              types.name AS "workTypeName",
              entries.volume::float AS volume,
              entries.unit,
              entries.performer
       FROM work_log_entries entries
       JOIN work_types types ON types.id = entries.work_type_id
       ${whereClause}
       ORDER BY entries.work_date ${query.sort === "asc" ? "ASC" : "DESC"},
                entries.id DESC`,
      parameters
    );
    response.json(result.rows);
  } catch (error) {
    next(error);
  }
});

app.post("/api/entries", async (request, response, next) => {
  try {
    const entry = entrySchema.parse(request.body);
    const result = await pool.query(
      `INSERT INTO work_log_entries (work_date, work_type_id, volume, unit, performer)
       VALUES ($1::date, $2, $3, $4, $5)
       RETURNING id`,
      [entry.date, entry.workTypeId, entry.volume, entry.unit, entry.performer]
    );
    response.status(201).json({ id: result.rows[0].id });
  } catch (error) {
    next(error);
  }
});

app.put("/api/entries/:id", async (request, response, next) => {
  try {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      response.status(400).json({ message: "Некорректный идентификатор записи" });
      return;
    }

    const entry = entrySchema.parse(request.body);
    const result = await pool.query(
      `UPDATE work_log_entries
       SET work_date = $1::date,
           work_type_id = $2,
           volume = $3,
           unit = $4,
           performer = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING id`,
      [
        entry.date,
        entry.workTypeId,
        entry.volume,
        entry.unit,
        entry.performer,
        id
      ]
    );

    if (result.rowCount === 0) {
      response.status(404).json({ message: "Запись не найдена" });
      return;
    }
    response.json({ id });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/entries/:id", async (request, response, next) => {
  try {
    const id = Number(request.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      response.status(400).json({ message: "Некорректный идентификатор записи" });
      return;
    }

    const result = await pool.query(
      "DELETE FROM work_log_entries WHERE id = $1",
      [id]
    );
    if (result.rowCount === 0) {
      response.status(404).json({ message: "Запись не найдена" });
      return;
    }
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({ message: error.issues[0]?.message ?? "Некорректные данные" });
    return;
  }

  if (typeof error === "object" && error !== null && "code" in error && error.code === "23503") {
    response.status(400).json({ message: "Выбран неизвестный вид работ" });
    return;
  }

  console.error(error);
  response.status(500).json({ message: "Внутренняя ошибка сервера" });
};

app.use(errorHandler);

initializeDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`API запущен на порту ${port}`);
    });
  })
  .catch((error: unknown) => {
    console.error("Не удалось подготовить базу данных", error);
    process.exit(1);
  });

