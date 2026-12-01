import type { SchemaViewUser } from "../../../src/api/accounts/types.ts";

/** People who appear in lists, as authors, leaders, participants and so on. */
export const people = [
  {
    name: "Alina Gareeva",
    email: "a.gareeva@innopolis.university",
    telegram: "alina_g",
  },
  {
    name: "Timur Khasanov",
    email: "t.khasanov@innopolis.university",
    telegram: "timurkh",
  },
  {
    name: "Мария Кузнецова",
    email: "m.kuznetsova@innopolis.university",
    telegram: null,
  },
  {
    name: "Daniil Volkov",
    email: "d.volkov@innopolis.university",
    telegram: "dvolkov",
  },
  {
    name: "Sofia Romanova",
    email: "s.romanova@innopolis.ru",
    telegram: "sofiarom",
  },
  {
    name: "Ruslan Nurgaliev",
    email: "r.nurgaliev@innopolis.university",
    telegram: null,
  },
  {
    name: "Ekaterina Belova-Ivanovskaya",
    email: "e.belova@innopolis.university",
    telegram: "katya_b",
  },
  {
    name: "Kirill Orlov",
    email: "k.orlov@innopolis.ru",
    telegram: "kirill_orlov",
  },
] as const;

export const users: SchemaViewUser[] = people.map((person, index) => ({
  id: `65f6ef2847289ea08482${String(index).padStart(4, "0")}`,
  innopolis_info: {
    email: person.email,
    name: person.name,
    is_student: person.email.endsWith(".university"),
    is_staff: person.email.endsWith(".ru"),
    is_college: false,
    updated_at: "2026-09-01T09:00:00Z",
  },
  telegram_info: person.telegram
    ? {
        id: 100000 + index,
        first_name: person.name.split(" ")[0],
        last_name: person.name.split(" ")[1] ?? null,
        username: person.telegram,
        photo_url: null,
        updated_at: "2026-09-01T09:00:00Z",
      }
    : null,
  innohassle_admin: index === 7,
  preferences: {},
}));
