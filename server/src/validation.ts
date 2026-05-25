import { z } from "zod";

export const entrySchema = z.object({
  date: z.string().date("Укажите корректную дату выполнения"),
  workTypeId: z.coerce.number().int().positive("Выберите вид работ"),
  volume: z.coerce.number().positive("Объём должен быть больше нуля"),
  unit: z.string().trim().min(1, "Укажите единицу измерения").max(20),
  performer: z.string().trim().min(2, "Укажите исполнителя").max(160)
});

export const listQuerySchema = z.object({
  date: z.string().date().optional(),
  sort: z.enum(["asc", "desc"]).default("desc")
});

