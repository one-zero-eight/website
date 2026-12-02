/**
 * Who opens the page. A persona is a base identity (signed out, student, staff,
 * InNoHassle admin) plus roles in individual services. The mocks answer the
 * "who am I" endpoints of every service from it.
 */
export type Persona = {
  /** `null` — signed out. */
  account: {
    name: string;
    email: string;
    isStudent: boolean;
    isStaff: boolean;
    isCollege: boolean;
    innohassleAdmin: boolean;
    telegram: boolean;
  } | null;
  clubs: { admin: boolean; leaderIn: string[] };
  events: { roles: string[] };
  boardGames: { admin: boolean };
  catix: { admin: boolean };
  sport: { admin: boolean; student: boolean; trainer: boolean };
  scheduleAssistant: { moderator: boolean };
  tabletennis: { admin: boolean };
};

const noRoles = {
  clubs: { admin: false, leaderIn: [] },
  events: { roles: [] },
  boardGames: { admin: false },
  catix: { admin: false },
  sport: { admin: false, student: false, trainer: false },
  scheduleAssistant: { moderator: false },
  tabletennis: { admin: false },
} satisfies Omit<Persona, "account">;

const student: Persona = {
  ...noRoles,
  account: {
    name: "Ivan Petrov",
    email: "i.petrov@innopolis.university",
    isStudent: true,
    isStaff: false,
    isCollege: false,
    innohassleAdmin: false,
    telegram: true,
  },
  sport: { admin: false, student: true, trainer: false },
};

export const personas = {
  anon: { ...noRoles, account: null },
  student,
  staff: {
    ...noRoles,
    account: {
      name: "Elena Smirnova",
      email: "e.smirnova@innopolis.ru",
      isStudent: false,
      isStaff: true,
      isCollege: false,
      innohassleAdmin: false,
      telegram: false,
    },
  },
  admin: {
    account: {
      name: "Artem Admin",
      email: "a.admin@innopolis.university",
      isStudent: true,
      isStaff: true,
      isCollege: false,
      innohassleAdmin: true,
      telegram: true,
    },
    clubs: { admin: true, leaderIn: [] },
    events: { roles: ["moderator", "event-manager"] },
    boardGames: { admin: true },
    catix: { admin: true },
    sport: { admin: true, student: true, trainer: false },
    scheduleAssistant: { moderator: true },
    tabletennis: { admin: true },
  },
  "clubs-leader": { ...student, clubs: { admin: false, leaderIn: ["chess"] } },
  "events-manager": { ...student, events: { roles: ["club-leader"] } },
  "events-moderator": { ...student, events: { roles: ["moderator"] } },
  "sport-trainer": {
    ...student,
    sport: { admin: false, student: false, trainer: true },
  },
  "sport-admin-trainer": {
    ...student,
    sport: { admin: true, student: false, trainer: true },
  },
  "sport-admin": {
    ...student,
    sport: { admin: true, student: false, trainer: false },
  },
} satisfies Record<string, Persona>;

export type PersonaId = keyof typeof personas;

export function getPersona(id: string): Persona {
  if (!(id in personas)) throw new Error(`Unknown persona: ${id}`);
  return personas[id as PersonaId];
}
