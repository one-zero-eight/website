import {
  CommonCourseClassTags,
  InstructorSlotPreferenceLevel,
  PlacementStatus,
  ReviewKind,
  RoomAttributeDefType,
  SectionConfigDefault_layoutAnyOf0,
  Weekday,
  type SchemaCourseConfig,
  type SchemaInstructor,
  type SchemaPublicTimetable,
  type SchemaReviewSlot,
  type SchemaTermConfig,
  type SchemaTermSummary,
  TermStatus,
} from "../../../src/api/schedule-assistant/types.ts";
import type { Persona } from "../../personas.ts";
import { api } from "../http.ts";
import { forbidden, notAuthenticated } from "./common.ts";

const groups = {
  cse1: "B24-CSE-01",
  cse2: "B24-CSE-02",
  dsai: "B24-DSAI-01",
};
const allGroups = Object.values(groups);

const timeSlots = [
  ["09:00", "10:30"],
  ["10:40", "12:10"],
  ["12:40", "14:10"],
  ["14:20", "15:50"],
  ["16:00", "17:30"],
  ["17:40", "19:10"],
].map(([start_time, end_time]) => ({ start_time, end_time }));

const term: SchemaTermConfig = {
  name: "Fall 2026",
  starting_day: Weekday.MONDAY,
  sections: [
    {
      code: "BS2",
      name: "Bachelor, 2nd year",
      name_ru: "Бакалавриат, 2 курс",
      default_layout: SectionConfigDefault_layoutAnyOf0.groups,
      programs: [
        {
          code: "CSE",
          name: "Computer Science and Engineering",
          tracks: [],
          groups: [groups.cse1, groups.cse2],
        },
        {
          code: "DSAI",
          name: "Data Science and AI",
          tracks: [],
          groups: [groups.dsai],
        },
      ],
    },
  ],
  instructor_positions: [
    "Professor",
    "Associate Professor",
    "Teaching Assistant",
  ],
  course_instructor_roles: ["primary", "ta"],
  course_component_tags: ["lec", "tut", "lab"],
  room_attributes: [
    {
      key: "projector",
      type: RoomAttributeDefType.boolean,
      hint: "Has a projector",
      enum_values: [],
    },
  ],
  periods: [
    {
      id: "main",
      name: "Main",
      name_ru: "Основной",
      ...{ start_date: "2026-08-31", end_date: "2026-12-20" },
    },
    ...[
      {
        id: "block-1",
        name: "Block 1",
        name_ru: "Блок 1",
        start_date: "2026-08-31",
        end_date: "2026-10-25",
      },
      {
        id: "block-2",
        name: "Block 2",
        name_ru: "Блок 2",
        start_date: "2026-10-26",
        end_date: "2026-12-20",
      },
    ],
  ],
  main_period: "main",
  time_grids: [
    {
      id: "main",
      name: "Main",
      name_ru: "Основная",
      days: [
        Weekday.MONDAY,
        Weekday.TUESDAY,
        Weekday.WEDNESDAY,
        Weekday.THURSDAY,
        Weekday.FRIDAY,
      ],
      time_slots: timeSlots,
    },
  ],
  main_time_grid: "main",
};

const instructors: SchemaInstructor[] = [
  {
    id: "ins-ivanov",
    name_en: "Pavel Ivanov",
    name_ru: "Павел Иванов",
    email: "p.ivanov@innopolis.ru",
    alias: "p.ivanov",
    position: "Professor",
    slot_preferences: [],
  },
  {
    id: "ins-sidorova",
    name_en: "Anna Sidorova",
    name_ru: "Анна Сидорова",
    email: "a.sidorova@innopolis.ru",
    alias: "a.sidorova",
    position: "Associate Professor",
    slot_preferences: [],
  },
  {
    id: "ins-kim",
    name_en: "Daniel Kim",
    name_ru: "Даниэль Ким",
    email: "d.kim@innopolis.ru",
    alias: "d.kim",
    position: "Associate Professor",
    slot_preferences: [],
  },
  {
    id: "ins-orlov",
    name_en: "Kirill Orlov",
    name_ru: "Кирилл Орлов",
    email: "k.orlov@innopolis.ru",
    alias: "k.orlov",
    position: "Teaching Assistant",
    slot_preferences: [],
  },
  {
    id: "ins-gareeva",
    name_en: "Alina Gareeva",
    name_ru: "Алина Гареева",
    email: "a.gareeva@innopolis.ru",
    alias: "a.gareeva",
    position: "Teaching Assistant",
    slot_preferences: [],
  },
];

const rooms = [
  { id: "105", name: "105", capacity: 120, features: { projector: true } },
  { id: "106", name: "106", capacity: 90, features: { projector: true } },
  { id: "301", name: "301", capacity: 30, features: { projector: true } },
  { id: "312", name: "312", capacity: 30, features: { projector: false } },
  { id: "314", name: "314", capacity: 30, features: { projector: true } },
];

function weekly(
  weekday: Weekday,
  slot: number,
  room: string,
  instructor: string,
) {
  return { weekday, ...timeSlots[slot], room, instructor };
}

function course(
  name: string,
  nameRu: string,
  short: string,
  color: string,
  lecturer: string,
  ta: string,
  lecture: ReturnType<typeof weekly>,
  labs: ReturnType<typeof weekly>[],
): SchemaCourseConfig {
  return {
    name,
    name_ru: nameRu,
    short_name: short,
    short_name_ru: short,
    color,
    section_code: "BS2",
    notes: "",
    moodle_url: "https://moodle.innopolis.university/course/view.php?id=1000",
    instructors: [
      { id: lecturer, role: "primary" },
      { id: ta, role: "ta" },
    ],
    components: [
      {
        tag: CommonCourseClassTags.lec,
        per_week: 1,
        instructor_pool: [lecturer],
        audience: allGroups,
        per_group: false,
        sessions: [{ audience: allGroups, weekly_pattern: [lecture] }],
      },
      {
        tag: CommonCourseClassTags.lab,
        per_week: 1,
        instructor_pool: [ta],
        audience: allGroups,
        per_group: true,
        sessions: labs.map((lab, index) => ({
          audience: [allGroups[index]],
          weekly_pattern: [lab],
        })),
      },
    ],
  };
}

const courses: SchemaCourseConfig[] = [
  course(
    "Operating Systems",
    "Операционные системы",
    "OS",
    "#7c3aed",
    "ins-ivanov",
    "ins-orlov",
    weekly(Weekday.MONDAY, 0, "105", "ins-ivanov"),
    [
      weekly(Weekday.MONDAY, 1, "312", "ins-orlov"),
      weekly(Weekday.MONDAY, 2, "312", "ins-orlov"),
      weekly(Weekday.TUESDAY, 3, "312", "ins-orlov"),
    ],
  ),
  course(
    "Probability and Statistics",
    "Теория вероятностей и статистика",
    "P&S",
    "#0891b2",
    "ins-sidorova",
    "ins-gareeva",
    weekly(Weekday.TUESDAY, 0, "106", "ins-sidorova"),
    [
      weekly(Weekday.WEDNESDAY, 1, "301", "ins-gareeva"),
      weekly(Weekday.WEDNESDAY, 2, "301", "ins-gareeva"),
      weekly(Weekday.THURSDAY, 1, "301", "ins-gareeva"),
    ],
  ),
  course(
    "Computer Networks",
    "Компьютерные сети",
    "Networks",
    "#ea580c",
    "ins-kim",
    "ins-orlov",
    weekly(Weekday.THURSDAY, 0, "105", "ins-kim"),
    [
      weekly(Weekday.FRIDAY, 1, "314", "ins-orlov"),
      weekly(Weekday.FRIDAY, 2, "314", "ins-orlov"),
      weekly(Weekday.FRIDAY, 3, "314", "ins-orlov"),
    ],
  ),
];

const studentGroups = allGroups.map((code, groupIndex) => ({
  code,
  name: code,
  estimated_size: 25 + groupIndex * 3,
  students: Array.from(
    { length: 4 },
    (_, index) => `student${groupIndex}${index}@innopolis.university`,
  ),
}));

const timetable: SchemaPublicTimetable = {
  term: {
    name: term.name,
    starting_day: term.starting_day,
    sections: term.sections?.map((section) => ({
      code: section.code,
      name: section.name,
      name_ru: section.name_ru,
      default_layout: null,
      programs: section.programs,
    })),
    periods: term.periods,
    main_period: term.main_period,
    time_grids: term.time_grids,
    main_time_grid: term.main_time_grid,
  },
  rooms: rooms.map(({ id, name, capacity }) => ({ id, name, capacity })),
  instructors: instructors.map(
    ({ slot_preferences: _, ...instructor }) => instructor,
  ),
  students_groups: studentGroups.map(({ code, name }) => ({ code, name })),
  courses: courses.map((item) => ({
    ...item,
    components: item.components.map((component) => ({
      tag: component.tag,
      audience: component.audience,
      sessions: component.sessions,
    })),
  })),
};

function reviewSlot(
  id: string,
  label: string,
  date: string,
  slot: number,
  room: string,
  kind: ReviewKind,
): SchemaReviewSlot {
  return {
    slot_id: id,
    label,
    date,
    ...timeSlots[slot],
    room,
    bookable: kind !== ReviewKind.booked,
    disabled_reason: null,
    recurring: true,
    review_kind: kind,
    partially_booked: false,
    can_split: false,
    conflicts:
      kind === ReviewKind.conflict
        ? [
            {
              start: `${date}T09:00:00+03:00`,
              end: `${date}T10:30:00+03:00`,
              title: "Thesis defense",
              room_id: room,
            },
          ]
        : [],
    room_response: kind === ReviewKind.booked ? "Accept" : "",
    booking_ids: [],
    recurrence_start: "2026-08-31",
    recurrence_end: "2026-12-20",
    occurrence_dates: [],
    covered_dates: [],
    missing_dates: [],
    can_cancel: kind === ReviewKind.booked,
  };
}

const TERM_ID = "fall-2026";

const termSummary: SchemaTermSummary = {
  id: TERM_ID,
  name: "Fall 2026",
  status: TermStatus.published,
  semester: { start_date: "2026-08-31", end_date: "2026-12-20" },
  teaching_window: { start_date: "2026-08-31", end_date: "2026-12-20" },
};

export function scheduleAssistantHandlers(persona: Persona) {
  const account = persona.account;
  const moderator = persona.scheduleAssistant.moderator;
  const moderatorOnly = <T>(value: T) =>
    !account ? notAuthenticated() : moderator ? value : forbidden();

  return [
    api.scheduleAssistant.get("/me", ({ response }) =>
      account
        ? response(200).json({ email: account.email, is_moderator: moderator })
        : notAuthenticated(),
    ),
    api.scheduleAssistant.get("/terms/", ({ response }) =>
      response(200).json([termSummary]),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/me/student-groups",
      ({ response }) =>
        account ? response(200).json([groups.cse1]) : notAuthenticated(),
    ),
    api.scheduleAssistant.get("/terms/{term_id}/timetable", ({ response }) =>
      response(200).json(timetable),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule-config/term",
      ({ response }) => moderatorOnly(response(200).json(term)),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule/placement-status",
      ({ response }) => {
        const covered = {
          status: PlacementStatus.covered,
          placed: 1,
          required: 1,
        };
        const byGroup = Object.fromEntries(
          allGroups.map((group) => [group, covered]),
        );
        return moderatorOnly(
          response(200).json(
            Object.fromEntries(
              courses.map((course) => [
                course.name,
                [
                  { ...covered, by_group: {} },
                  {
                    status: PlacementStatus.covered,
                    placed: allGroups.length,
                    required: allGroups.length,
                    by_group: byGroup,
                  },
                ],
              ]),
            ),
          ),
        );
      },
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule-config/courses",
      ({ response }) => moderatorOnly(response(200).json(courses)),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule-config/instructors",
      ({ response }) => moderatorOnly(response(200).json(instructors)),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule-config/instructors/meetings-counts",
      ({ response }) =>
        moderatorOnly(
          response(200).json({
            counts: {
              "ins-ivanov": 2,
              "ins-sidorova": 2,
              "ins-kim": 2,
              "ins-orlov": 9,
              "ins-gareeva": 3,
            },
          }),
        ),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule-config/rooms",
      ({ response }) => moderatorOnly(response(200).json(rooms)),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/schedule-config/student-groups",
      ({ response }) => moderatorOnly(response(200).json(studentGroups)),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/distributions/uploads",
      ({ response }) =>
        moderatorOnly(
          response(200).json([
            {
              id: "upload-1",
              section_code: "BS2",
              filename: "BS2 distribution F26.xlsx",
              content_type:
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              uploaded_by: "a.admin@innopolis.university",
              uploaded_at: "2026-08-25T12:00:00Z",
              sheet_name: "Groups",
              email_column: "Email",
              membership_columns: ["Group"],
              stats: {
                row_count: 84,
                email_count: 84,
                label_count: 3,
                mapped_label_count: 3,
                skipped_label_count: 0,
                updated_group_count: 3,
              },
              updated_group_count: 3,
              skipped_label_count: 0,
              revision: 2,
              file_size: 24576,
            },
          ]),
        ),
    ),
    api.scheduleAssistant.get("/bookings/jobs/current", ({ response }) =>
      moderatorOnly(response(200).json(null)),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/bookings/review",
      ({ response }) =>
        moderatorOnly(
          response(200).json({
            programs: [
              {
                program_id: "BS2-CSE",
                name: "BS2 Computer Science and Engineering",
                courses: courses.map((item, courseIndex) => ({
                  course_id: `course-${courseIndex}`,
                  name: item.name,
                  components: [
                    {
                      component_id: `course-${courseIndex}-lec`,
                      label: `${item.short_name} lecture`,
                      slots: [
                        reviewSlot(
                          `slot-${courseIndex}`,
                          `${item.short_name} lecture`,
                          "2026-10-19",
                          0,
                          String(
                            item.components[0].sessions?.[0].weekly_pattern?.[0]
                              .room,
                          ),
                          [
                            ReviewKind.booked,
                            ReviewKind.ready,
                            ReviewKind.conflict,
                          ][courseIndex],
                        ),
                      ],
                    },
                  ],
                })),
              },
            ],
            extra_auto_bookings: [],
            updates: [],
          }),
        ),
    ),
    api.scheduleAssistant.get(
      "/terms/{term_id}/instructor-preferences/me",
      ({ response }) =>
        account
          ? response(200).json({
              term_id: TERM_ID,
              instructor_id: "ins-sidorova",
              instructor_name: "Anna Sidorova",
              email: account.email,
              term,
              slot_preferences: [
                {
                  weekday: Weekday.MONDAY,
                  start_time: "09:00",
                  level: InstructorSlotPreferenceLevel.banned,
                },
                {
                  weekday: Weekday.TUESDAY,
                  start_time: "09:00",
                  level: InstructorSlotPreferenceLevel.preferred,
                },
                {
                  weekday: Weekday.TUESDAY,
                  start_time: "10:40",
                  level: InstructorSlotPreferenceLevel.preferred,
                },
                {
                  weekday: Weekday.FRIDAY,
                  start_time: "17:40",
                  level: InstructorSlotPreferenceLevel.discouraged,
                },
              ],
            })
          : notAuthenticated(),
    ),
  ];
}
