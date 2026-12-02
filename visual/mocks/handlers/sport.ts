import {
  MedicalGroupReferenceSchemaStatus,
  MedicalLeaveReferenceSchemaStatus,
  type SchemaTrainingInfoPersonalSchema,
  type SchemaTrainingInfoSchema,
} from "../../../src/api/sport/types.ts";
import type { Persona } from "../../personas.ts";
import { people } from "../data/people.ts";
import { toMoscowIso } from "../data/time.ts";
import { api } from "../http.ts";
import { notAuthenticated, notFound } from "./common.ts";
import { fitnessTestHandlers } from "./fitness-test.ts";

const DAY = 24 * 60 * 60 * 1000;

const trainer = {
  id: 501,
  email: "s.trainer@innopolis.ru",
  full_name: "Sergey Trainer",
};

type Template = {
  weekday: number; // 0 = Monday
  time: string;
  hours: number;
  sportId: number;
  sport: string;
  group: string;
  groupId: number;
  location: string;
  checkedIn: boolean;
  club?: boolean;
};

const templates: Template[] = [
  {
    weekday: 0,
    time: "18:00",
    hours: 1.5,
    sportId: 1,
    sport: "Football",
    group: "Football — beginners",
    groupId: 11,
    location: "Field",
    checkedIn: false,
  },
  {
    weekday: 1,
    time: "19:00",
    hours: 1,
    sportId: 2,
    sport: "Swimming",
    group: "Swimming",
    groupId: 21,
    location: "Pool",
    checkedIn: true,
  },
  {
    weekday: 2,
    time: "08:00",
    hours: 1,
    sportId: 3,
    sport: "Yoga",
    group: "Morning yoga",
    groupId: 31,
    location: "Hall 2",
    checkedIn: false,
  },
  {
    weekday: 3,
    time: "19:00",
    hours: 1.5,
    sportId: 1,
    sport: "Football",
    group: "Football — beginners",
    groupId: 11,
    location: "Field",
    checkedIn: true,
  },
  {
    weekday: 4,
    time: "17:00",
    hours: 1.5,
    sportId: 4,
    sport: "Table tennis",
    group: "Настольный теннис",
    groupId: 41,
    location: "Hall 1",
    checkedIn: false,
    club: true,
  },
  {
    weekday: 5,
    time: "11:00",
    hours: 2,
    sportId: 5,
    sport: "Running club",
    group: "Running club",
    groupId: 51,
    location: "Stadium",
    checkedIn: false,
    club: true,
  },
];

const trainerGroupIds = new Set([11, 21]);

function mondayOf(date: Date) {
  const moscow = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const weekday = (moscow.getUTCDay() + 6) % 7;
  const monday =
    Date.UTC(
      moscow.getUTCFullYear(),
      moscow.getUTCMonth(),
      moscow.getUTCDate(),
    ) -
    weekday * DAY;
  return new Date(monday - 3 * 60 * 60 * 1000); // 00:00 MSK
}

function training(
  template: Template,
  start: Date,
  id: number,
): SchemaTrainingInfoSchema {
  const end = new Date(start.getTime() + template.hours * 60 * 60 * 1000);
  return {
    id,
    start: toMoscowIso(start),
    end: toMoscowIso(end),
    is_all_day: false,
    training_location: { id: template.groupId, name: template.location },
    display_name: template.group,
    sport_name: template.sport,
    group_name: template.group,
    training_custom_name: null,
    is_accredited: !template.club,
    is_club: !!template.club,
    is_paid: false,
    sport_id: template.sportId,
    group_id: template.groupId,
    checkins_count: 8 + (id % 9),
    max_checkins: 20,
  };
}

/** Trainings in [from, to], repeating the weekly templates. */
function trainingsBetween(from: Date, to: Date) {
  const result: { template: Template; training: SchemaTrainingInfoSchema }[] =
    [];
  for (
    let week = mondayOf(from);
    week <= to;
    week = new Date(week.getTime() + 7 * DAY)
  ) {
    for (const template of templates) {
      const [hours, minutes] = template.time.split(":").map(Number);
      const start = new Date(
        week.getTime() +
          template.weekday * DAY +
          (hours * 60 + minutes) * 60 * 1000,
      );
      if (start < from || start > to) continue;
      const id = Math.floor(start.getTime() / 1000 / 60) + template.groupId;
      result.push({ template, training: training(template, start, id) });
    }
  }
  return result;
}

export function sportHandlers(persona: Persona) {
  const { sport, account } = persona;
  const hasProfile =
    !!account && (sport.student || sport.trainer || sport.admin);

  return [
    ...fitnessTestHandlers(persona),
    api.sport.get("/users/me", ({ response }) => {
      if (!account) return notAuthenticated();
      return response(200).json({
        user_id: 1001,
        email: account.email,
        full_name: account.name,
        is_admin: sport.admin,
        student_info: sport.student
          ? {
              student_status: "Normal",
              medical_group: "General",
              is_college: false,
              course: 2,
            }
          : null,
        trainer_info: sport.trainer
          ? {
              groups: [
                { id: 11, display_name: "Football — beginners" },
                { id: 21, display_name: "Swimming" },
              ],
            }
          : null,
      });
    }),
    api.sport.get("/users/me/schedule", ({ query, response }) => {
      if (!hasProfile) return notAuthenticated();
      const from = new Date(query.get("start") ?? "");
      const to = new Date(query.get("end") ?? "");
      const rows: SchemaTrainingInfoPersonalSchema[] = trainingsBetween(
        from,
        to,
      )
        .filter(
          ({ template }) =>
            !sport.trainer ||
            trainerGroupIds.has(template.groupId) ||
            !sport.student,
        )
        .map(({ template, training }) => {
          const isTrainerGroup =
            sport.trainer && trainerGroupIds.has(template.groupId);
          return {
            training,
            checked_in: sport.student && template.checkedIn,
            can_check_in: sport.student && !template.checkedIn,
            can_grade: isTrainerGroup,
            can_edit: isTrainerGroup,
          };
        });
      return response(200).json(rows);
    }),
    api.sport.get("/semesters/current", ({ response }) =>
      response(200).json({
        id: 42,
        name: "F26",
        start: "2026-08-31",
        end: "2026-12-20",
        required_hours: 30,
      }),
    ),
    api.sport.get("/students/{student_id}/hours-summary", ({ response }) =>
      response(200).json({
        semester_id: 42,
        debt: 0,
        self_sport_hours: 4,
        hours_from_groups: 13.5,
        required_hours: 30,
      }),
    ),
    api.sport.get("/students/{student_id}/better-than", ({ response }) =>
      response(200).json({ better_than: 64 }),
    ),
    api.sport.get("/students/{student_id}/semester-history", ({ response }) =>
      response(200).json([
        {
          semester_id: 42,
          semester_name: "F26",
          semester_start: "2026-08-31",
          semester_end: "2026-12-20",
          required_hours: 30,
          total_hours: 17.5,
          trainings: trainingsBetween(
            new Date("2026-09-01T00:00:00+03:00"),
            new Date("2026-10-14T00:00:00+03:00"),
          )
            .filter(({ template }) => template.checkedIn)
            .map(({ template, training }) => ({
              training_id: training.id,
              date: training.start.slice(0, 10),
              time: template.time,
              hours: template.hours,
              group_name: template.group,
              sport_name: template.sport,
              training_class: null,
              custom_name: null,
            })),
          fitness_tests: [],
        },
        {
          semester_id: 41,
          semester_name: "S26",
          semester_start: "2026-01-19",
          semester_end: "2026-05-31",
          required_hours: 30,
          total_hours: 32,
          trainings: [
            {
              training_id: 9001,
              date: "2026-03-12",
              time: "19:00",
              hours: 1.5,
              group_name: "Football — beginners",
              sport_name: "Football",
              training_class: null,
              custom_name: null,
            },
            {
              training_id: 9002,
              date: "2026-03-19",
              time: "19:00",
              hours: 1.5,
              group_name: "Football — beginners",
              sport_name: "Football",
              training_class: null,
              custom_name: null,
            },
          ],
          fitness_tests: [
            {
              session: {
                id: 7,
                semester_id: 41,
                retake: false,
                date: "2026-04-20",
                teacher: trainer.full_name,
              },
              exercise_results: [
                {
                  exercise_id: 1,
                  exercise_name: "Push-ups",
                  unit: "times",
                  value: 32,
                  display_value: "32",
                  score: 5,
                  max_score: 5,
                },
                {
                  exercise_id: 2,
                  exercise_name: "Shuttle run 4×9",
                  unit: "sec",
                  value: 10.2,
                  display_value: "10.2",
                  score: 3,
                  max_score: 5,
                },
              ],
              total_score: 8,
              max_score: 10,
              passed: true,
              is_complete: true,
            },
          ],
        },
      ]),
    ),
    api.sport.get("/sports", ({ response }) =>
      response(200).json(
        [
          ...new Map(templates.map((item) => [item.sportId, item])).values(),
        ].map((item) => ({
          id: item.sportId,
          name: item.sport,
          description: `${item.sport} trainings for students of all levels.`,
          groups: [
            {
              id: item.groupId,
              display_name: item.group,
              group_name: item.group,
              capacity: 20,
              is_accredited: !item.club,
              is_club: !!item.club,
              is_paid: false,
              trainers: [trainer],
              allowed_medical_groups: ["General", "Preparatory"],
              allowed_education_level: 0,
            },
          ],
        })),
      ),
    ),
    api.sport.get("/info/curators", ({ response }) =>
      response(200).json([
        {
          course: 1,
          curator_name: "Alina Gareeva",
          curator_telegram: "alina_g",
        },
        {
          course: 2,
          curator_name: "Timur Khasanov",
          curator_telegram: "timurkh",
        },
        { course: 3, curator_name: null, curator_telegram: null },
      ]),
    ),
    api.sport.get("/medical-groups", ({ response }) =>
      response(200).json([
        { id: 1, name: "General", description: "No restrictions" },
        { id: 2, name: "Preparatory", description: "Limited intensity" },
        {
          id: 3,
          name: "Special",
          description: "Special program by the doctor's recommendation",
        },
      ]),
    ),
    api.sport.get("/medical-group-history", ({ response }) =>
      response(200).json([
        {
          id: 1,
          medical_group_id: 1,
          medical_group_name: "General",
          changed: "2026-09-05T10:00:00+03:00",
        },
      ]),
    ),
    api.sport.get("/references/medical-group", ({ response }) =>
      response(200).json([
        {
          id: 1,
          semester_id: 42,
          semester_name: "F26",
          uploaded: "2026-09-03T12:00:00+03:00",
          status: MedicalGroupReferenceSchemaStatus.approved,
          comment: null,
          student_comment: "086/у form",
        },
      ]),
    ),
    api.sport.get("/references/medical-leave", ({ response }) =>
      response(200).json([
        {
          id: 2,
          semester_id: 42,
          semester_name: "F26",
          start: "2026-09-21",
          end: "2026-09-25",
          hours: 3,
          uploaded: "2026-09-26T09:00:00+03:00",
          status: MedicalLeaveReferenceSchemaStatus.in_review,
          comment: null,
          student_comment: "Flu",
        },
      ]),
    ),
    api.sport.get("/self-sport/reports", ({ response }) =>
      response(200).json([
        {
          id: 3,
          student_email: account?.email ?? "",
          student_name: account?.name ?? null,
          training_type_name: "Running",
          hours: 2,
          uploaded: "2026-10-05T20:00:00+03:00",
          approval: true,
          debt: false,
          semester_id: 42,
          semester_name: "F26",
          link: "https://www.strava.com/activities/1234567890",
          comment: null,
          student_comment: null,
        },
        {
          id: 4,
          student_email: account?.email ?? "",
          student_name: account?.name ?? null,
          training_type_name: "Cycling",
          hours: 2,
          uploaded: "2026-10-12T18:30:00+03:00",
          approval: null,
          debt: false,
          semester_id: 42,
          semester_name: "F26",
          link: "https://www.strava.com/activities/1234567999",
          comment: null,
          student_comment: "Evening ride",
        },
      ]),
    ),
    api.sport.get("/self-sport/types", ({ response }) =>
      response(200).json([
        { id: 1, name: "Running", application_rule: "At least 5 km" },
        { id: 2, name: "Cycling", application_rule: "At least 20 km" },
      ]),
    ),
    api.sport.get("/sport-groups/{group_id}", ({ params, response }) => {
      const item = templates.find(
        (template) => template.groupId === Number(params.group_id),
      );
      if (!item) return notFound();
      return response(200).json({
        id: item.groupId,
        display_name: item.group,
        sport_name: item.sport,
        group_name: item.group,
        capacity: 20,
        is_accredited: !item.club,
        is_club: !!item.club,
        is_paid: false,
        sport_id: item.sportId,
        sport_description: `${item.sport} trainings for students of all levels.`,
        trainers: [trainer],
        allowed_medical_groups: ["General", "Preparatory"],
        allowed_education_level: 0,
      });
    }),
    api.sport.get("/trainings/{training_id}/attendance", ({ response }) =>
      response(200).json({
        group_name: "Football — beginners",
        start: "2026-10-12T18:00:00+03:00",
        academic_duration: 2,
        grades: people.slice(0, 5).map((person, index) => ({
          id: 2000 + index,
          first_name: person.name.split(" ")[0],
          last_name: person.name.split(" ")[1] ?? "",
          email: person.email,
          medical_group: "General",
          hours: index % 2 === 0 ? 1.5 : 0,
        })),
      }),
    ),
  ];
}
