import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type WorkType = {
  id: number;
  name: string;
};

type Entry = {
  id: number;
  date: string;
  workTypeId: number;
  workTypeName: string;
  volume: number;
  unit: string;
  performer: string;
};

type EntryForm = {
  date: string;
  workTypeId: string;
  volume: string;
  unit: string;
  performer: string;
};

function getTodayForInput(): string {
  const today = new Date();
  const localTime = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 10);
}

function createEmptyForm(workTypeId = ""): EntryForm {
  return {
    date: getTodayForInput(),
    workTypeId,
    volume: "",
    unit: "м³",
    performer: ""
  };
}

async function getErrorMessage(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as { message?: string } | null;
  return payload?.message ?? "Ошибка при выполнении запроса";
}

function formatDate(date: string): string {
  return new Intl.DateTimeFormat("ru-RU").format(new Date(`${date}T00:00:00`));
}

function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [workTypes, setWorkTypes] = useState<WorkType[]>([]);
  const [form, setForm] = useState<EntryForm>(() => createEmptyForm());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filterDate, setFilterDate] = useState("");
  const [sort, setSort] = useState<"asc" | "desc">("desc");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setError("");
    const query = new URLSearchParams({ sort });
    if (filterDate) {
      query.set("date", filterDate);
    }

    try {
      const response = await fetch(`/api/entries?${query.toString()}`);
      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }
      setEntries((await response.json()) as Entry[]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось загрузить журнал");
    } finally {
      setIsLoading(false);
    }
  }, [filterDate, sort]);

  useEffect(() => {
    fetch("/api/work-types")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await getErrorMessage(response));
        }
        return response.json() as Promise<WorkType[]>;
      })
      .then((types) => {
        setWorkTypes(types);
        setForm((current) => ({
          ...current,
          workTypeId: current.workTypeId || String(types[0]?.id ?? "")
        }));
      })
      .catch((requestError: Error) => setError(requestError.message));
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const totalVolumeLabel = useMemo(() => {
    const units = new Set(entries.map((entry) => entry.unit));
    if (units.size !== 1 || entries.length === 0) {
      return null;
    }
    const total = entries.reduce((sum, entry) => sum + entry.volume, 0);
    return `${total.toLocaleString("ru-RU")} ${entries[0].unit}`;
  }, [entries]);

  function updateForm<K extends keyof EntryForm>(key: K, value: EntryForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(createEmptyForm(String(workTypes[0]?.id ?? "")));
  }

  function beginEdit(entry: Entry) {
    setEditingId(entry.id);
    setForm({
      date: entry.date,
      workTypeId: String(entry.workTypeId),
      volume: String(entry.volume),
      unit: entry.unit,
      performer: entry.performer
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const response = await fetch(
        editingId === null ? "/api/entries" : `/api/entries/${editingId}`,
        {
          method: editingId === null ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            workTypeId: Number(form.workTypeId),
            volume: Number(form.volume)
          })
        }
      );
      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }
      cancelEdit();
      await loadEntries();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось сохранить запись");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteEntry(id: number) {
    if (!window.confirm("Удалить запись из журнала?")) {
      return;
    }

    setError("");
    try {
      const response = await fetch(`/api/entries/${id}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }
      if (editingId === id) {
        cancelEdit();
      }
      await loadEntries();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Не удалось удалить запись");
    }
  }

  return (
    <main className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Строительный объект</p>
          <h1>Журнал работ</h1>
          <p className="description">Учёт выполненных объёмов и ответственных исполнителей по дням</p>
        </div>
        <div className="counter">
          <span>Записей в выборке</span>
          <strong>{entries.length}</strong>
          {totalVolumeLabel && <small>Всего: {totalVolumeLabel}</small>}
        </div>
      </header>

      {error && <div className="alert" role="alert">{error}</div>}

      <section className="card form-card">
        <div className="section-title">
          <h2>{editingId === null ? "Новая запись" : "Редактирование записи"}</h2>
          {editingId !== null && <button className="link-button" onClick={cancelEdit}>Отменить</button>}
        </div>
        <form className="entry-form" onSubmit={handleSubmit}>
          <label>
            Дата выполнения
            <input required type="date" value={form.date} onChange={(event) => updateForm("date", event.target.value)} />
          </label>
          <label className="work-type">
            Вид работ
            <select required value={form.workTypeId} onChange={(event) => updateForm("workTypeId", event.target.value)}>
              <option value="" disabled>Выберите вид работ</option>
              {workTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
          </label>
          <label>
            Объём
            <input required min="0.001" step="0.001" type="number" placeholder="24" value={form.volume} onChange={(event) => updateForm("volume", event.target.value)} />
          </label>
          <label>
            Ед. измерения
            <input required maxLength={20} placeholder="м³" value={form.unit} onChange={(event) => updateForm("unit", event.target.value)} />
          </label>
          <label className="performer">
            Исполнитель
            <input required minLength={2} maxLength={160} placeholder="Иванов Иван Иванович" value={form.performer} onChange={(event) => updateForm("performer", event.target.value)} />
          </label>
          <button className="primary" disabled={isSaving} type="submit">
            {isSaving ? "Сохранение..." : editingId === null ? "Добавить" : "Сохранить"}
          </button>
        </form>
      </section>

      <section className="card journal-card">
        <div className="toolbar">
          <h2>Записи журнала</h2>
          <div className="filters">
            <label>
              Дата
              <input type="date" value={filterDate} onChange={(event) => setFilterDate(event.target.value)} />
            </label>
            <label>
              Сортировка
              <select value={sort} onChange={(event) => setSort(event.target.value as "asc" | "desc")}>
                <option value="desc">Сначала новые</option>
                <option value="asc">Сначала старые</option>
              </select>
            </label>
            {filterDate && <button className="secondary" onClick={() => setFilterDate("")}>Сбросить</button>}
          </div>
        </div>

        {isLoading ? (
          <p className="state">Загрузка записей...</p>
        ) : entries.length === 0 ? (
          <p className="state">Записей по выбранным условиям нет.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Вид работ</th>
                  <th>Объём</th>
                  <th>Исполнитель</th>
                  <th aria-label="Действия" />
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDate(entry.date)}</td>
                    <td className="work-name">{entry.workTypeName}</td>
                    <td>{entry.volume.toLocaleString("ru-RU")} {entry.unit}</td>
                    <td>{entry.performer}</td>
                    <td className="actions">
                      <button className="link-button" onClick={() => beginEdit(entry)}>Изменить</button>
                      <button className="delete-button" onClick={() => void deleteEntry(entry.id)}>Удалить</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
