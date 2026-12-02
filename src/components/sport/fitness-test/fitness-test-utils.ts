import type {
  SchemaFitnessTestExerciseSchema,
  SchemaFitnessTestStudentSchema,
} from "@/api/sport/types.ts";
import type { FitnessDraft } from "./fitness-result-store";

export function fitnessDate(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatFitnessValue(
  exercise: SchemaFitnessTestExerciseSchema,
  value: number | null | undefined,
) {
  if (value == null) return "";
  if (exercise.unit === "second(s)" && !exercise.select.length) {
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
  }
  return String(value);
}

/** undefined is an incomplete/invalid draft; null is an intentional clear. */
export function parseFitnessValue(
  exercise: SchemaFitnessTestExerciseSchema,
  text: string,
): number | null | undefined {
  if (text === "") return null;
  let value: number;
  if (exercise.unit === "second(s)" && !exercise.select.length) {
    if (!/^\d+:[0-5]\d$/.test(text)) return undefined;
    const [minutes, seconds] = text.split(":").map(Number);
    value = minutes * 60 + seconds;
  } else {
    if (!/^\d+$/.test(text)) return undefined;
    value = Number(text);
  }
  if (!Number.isSafeInteger(value) || value > 2147483647) return undefined;
  if (exercise.select.length && value >= exercise.select.length)
    return undefined;
  return value;
}

export function fitnessCellKey(studentId: number, exerciseId: number) {
  return `${studentId}:${exerciseId}`;
}

export function getFitnessStudentProgress(
  student: SchemaFitnessTestStudentSchema,
  exercises: SchemaFitnessTestExerciseSchema[],
  drafts: Record<string, FitnessDraft>,
) {
  const cells = exercises.map((exercise) => {
    const draft = drafts[fitnessCellKey(student.student_id, exercise.id)];
    return { draft, value: draft ? draft.value : student.values[exercise.id] };
  });
  return {
    started: cells.some(({ value }) => value != null),
    complete: cells.length > 0 && cells.every(({ value }) => value != null),
    hasDraft: cells.some(({ draft }) => !!draft),
  };
}
