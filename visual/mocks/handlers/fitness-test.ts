import type {
  SchemaFitnessTestDetailSchema,
  SchemaFitnessTestListItemSchema,
  SchemaFitnessTestStudentSchema,
} from "../../../src/api/sport/types.ts";
import type { Persona } from "../../personas.ts";
import { FIXED_TIME } from "../../support/environment.ts";
import { ids } from "../data/ids.ts";
import { api } from "../http.ts";
import { forbidden, notAuthenticated, notFound } from "./common.ts";

export function fitnessTestHandlers(persona: Persona) {
  const exercises: SchemaFitnessTestDetailSchema["exercises"] = [
    {
      id: 36,
      name: "Tilt",
      unit: null,
      threshold: 0,
      select: ["No touch", "Fingers", "Fists", "Palms"],
    },
    { id: 37, name: "Crunches", unit: "rep(s)", threshold: 0, select: [] },
    { id: 38, name: "Push-ups", unit: "rep(s)", threshold: 0, select: [] },
    { id: 39, name: "Run", unit: "second(s)", threshold: 0, select: [] },
  ];
  const students: SchemaFitnessTestStudentSchema[] = Array.from(
    { length: 40 },
    (_, index): SchemaFitnessTestStudentSchema => ({
      student_id: 1001 + index,
      first_name:
        index === 0 ? "Ivan" : `Student ${String(index + 1).padStart(2, "0")}`,
      last_name: index === 0 ? "Petrov" : "Example",
      email: `fitness.student${index + 1}@example.test`,
      values: index < 3 ? { 36: 2, 37: 35, 38: 20, 39: 125 } : {},
    }),
  );
  const item: SchemaFitnessTestListItemSchema = {
    session_id: ids.fitnessSessionId,
    training_id: 901,
    title: "Fitness test — F26",
    date: "2026-10-14T15:00:00+03:00",
    end: "2026-10-14T15:15:00+03:00",
    location: "Sports complex",
    semester_id: 42,
    semester_name: "F26",
    can_edit: true,
    editable_until: "2026-10-15T00:00:00+03:00",
  };
  const sessions = new Map<number, SchemaFitnessTestDetailSchema>([
    [
      ids.fitnessSessionId,
      {
        session: item,
        server_now: FIXED_TIME.toISOString(),
        exercises,
        // Deliberately unsorted: the editor orders students by numeric ID.
        students: structuredClone(students).reverse(),
      },
    ],
  ]);
  let nextId = ids.fitnessSessionId + 1;
  return [
    api.sport.get("/fitness-test/sessions", ({ query, response }) => {
      if (!persona.account) return notAuthenticated();
      if (!persona.sport.admin) return forbidden();
      const date = query.get("date") ?? "2026-10-14";
      return response(200).json({
        date,
        server_now: FIXED_TIME.toISOString(),
        timezone: "Europe/Moscow",
        items:
          date === "2026-10-14"
            ? [...sessions.values()].map((s) => s.session)
            : [],
      });
    }),
    api.sport.post("/fitness-test/sessions", async ({ request, response }) => {
      if (!persona.sport.admin) return forbidden();
      const body = await request.json();
      if (body.training_id) return response(200).json(item);
      const sessionId = nextId++;
      const session = {
        ...item,
        session_id: sessionId,
        training_id: null,
        title: null,
        date: FIXED_TIME.toISOString(),
        end: null,
        location: null,
      };
      sessions.set(sessionId, {
        session,
        server_now: FIXED_TIME.toISOString(),
        exercises,
        students: [],
      });
      return response(200).json(session);
    }),
    api.sport.get(
      "/fitness-test/sessions/{session_id}",
      ({ params, response }) => {
        const session = sessions.get(Number(params.session_id));
        if (!session) return notFound();
        if (!persona.sport.admin) return forbidden();
        return response(200).json(session);
      },
    ),
    api.sport.get(
      "/fitness-test/sessions/{session_id}/suggest-student",
      ({ params, query, response }) => {
        const session = sessions.get(Number(params.session_id));
        if (!session) return notFound();
        if (!persona.sport.admin) return forbidden();
        const term = query.get("term")?.toLowerCase() ?? "";
        return response(200).json(
          students
            .filter((student) =>
              `${student.student_id} ${student.first_name} ${student.last_name} ${student.email}`
                .toLowerCase()
                .includes(term),
            )
            .slice(0, 10),
        );
      },
    ),
    api.sport.put(
      "/fitness-test/sessions/{session_id}/students/{student_id}",
      ({ params, response }) => {
        const session = sessions.get(Number(params.session_id));
        if (!session) return notFound();
        if (!persona.sport.admin) return forbidden();
        const studentId = Number(params.student_id);
        const existing = session.students.find(
          (student) => student.student_id === studentId,
        );
        if (existing) return response(200).json(existing);
        const found = students.find(
          (student) => student.student_id === studentId,
        );
        if (!found) return notFound();
        const student = {
          ...found,
          values: Object.fromEntries(
            session.exercises.map((exercise) => [exercise.id, null]),
          ),
        };
        session.students.unshift(student);
        return response(200).json(student);
      },
    ),
    api.sport.patch(
      "/fitness-test/sessions/{session_id}/results",
      async ({ params, request, response }) => {
        const session = sessions.get(Number(params.session_id));
        if (!session) return notFound();
        if (!persona.sport.admin) return forbidden();
        const body = await request.json();
        for (const change of body.changes) {
          const student = session.students.find(
            (s) => s.student_id === change.student_id,
          );
          if (!student) return notFound();
          const current = student.values[change.exercise_id] ?? null;
          if (current !== change.expected_value && current !== change.value)
            return response(409).json({
              detail: {
                code: "conflict",
                message: "Another trainer changed this result",
                cells: [
                  {
                    student_id: change.student_id,
                    exercise_id: change.exercise_id,
                    current_value: current,
                    message: "Another trainer changed this result",
                  },
                ],
              },
            });
        }
        for (const change of body.changes)
          session.students.find(
            (s) => s.student_id === change.student_id,
          )!.values[change.exercise_id] = change.value;
        return response(200).json(
          body.changes.map(({ student_id, exercise_id, value }) => ({
            student_id,
            exercise_id,
            value,
          })),
        );
      },
    ),
  ];
}
