import { $scheduleAssistant } from "@/api/schedule-assistant";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import type {
  SchemaDateRange,
  SchemaCourseConfig,
  SchemaInstructor,
  SchemaRoom,
  SchemaScheduleConfig,
  SchemaSectionProgram,
  SchemaStudentsGroups,
  SchemaTermConfig,
} from "@/api/schedule-assistant/types.ts";
import {
  buildScheduleConfig,
  deleteStudentGroupFromCourses,
  deleteStudentGroupFromTerm,
  getProgramFromTerm,
  mutateProgramInTerm,
  renameStudentGroupInCourses,
  renameStudentGroupInTerm,
} from "@/components/schedule-assistant/config/scheduleConfigUtils.ts";
import { getNormalizedTrack } from "@/components/schedule-assistant/settings/groups/normalizeTrackFromSectionProgram.ts";
import { useTermId } from "@/components/schedule-assistant/terms/TermContext.tsx";
import { useToast } from "@/components/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

export {
  deleteStudentGroupFromCourses,
  deleteStudentGroupFromTerm,
  formatTermTimeSlots,
  getProgramFromTerm,
  getScheduleSections,
  mutateProgramInTerm,
  parseTermTimeSlotsText,
  renameStudentGroupInCourses,
  renameStudentGroupInTerm,
} from "@/components/schedule-assistant/config/scheduleConfigUtils.ts";

function combineQueryState(
  queries: Array<{
    isPending: boolean;
    isError: boolean;
    error: unknown;
  }>,
) {
  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    error: queries.find((query) => query.error)?.error,
  };
}

function useScheduleConfigInvalidation() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["scheduleAssistant"] });
  }, [queryClient]);
}

const placementPath = "/terms/{term_id}/schedule/placement-status";

export function usePlacementStatus(
  range?: SchemaDateRange | null,
  enabled = true,
) {
  const termId = useTermId();
  return $scheduleAssistant.useQuery(
    "get",
    placementPath,
    { params: { path: { term_id: termId }, query: range ?? undefined } },
    { enabled, staleTime: 30_000 },
  );
}

function useInvalidatePlacement() {
  const client = useQueryClient();
  const termId = useTermId();
  return () =>
    client.invalidateQueries({
      queryKey: $scheduleAssistant.queryOptions("get", placementPath, {
        params: { path: { term_id: termId } },
      }).queryKey,
    });
}

function coursesQueryKey(termId: string) {
  return $scheduleAssistant.queryOptions(
    "get",
    "/terms/{term_id}/schedule-config/courses",
    {
      params: { path: { term_id: termId } },
    },
  ).queryKey;
}

function useCoursesCacheWrite() {
  const queryClient = useQueryClient();
  const termId = useTermId();
  return useCallback(
    (
      updater: (prev: SchemaCourseConfig[] | undefined) => SchemaCourseConfig[],
    ) => {
      queryClient.setQueryData(coursesQueryKey(termId), updater);
    },
    [queryClient, termId],
  );
}

function replaceCourseInList(
  prev: SchemaCourseConfig[] | undefined,
  pathName: string,
  nextCourse: SchemaCourseConfig,
) {
  if (!prev) return [nextCourse];
  const idx = prev.findIndex((course) => course.name === pathName);
  if (idx < 0) return [...prev, nextCourse];
  const next = prev.slice();
  next[idx] = nextCourse;
  return next;
}

function useScheduleConfigMutationToast() {
  const { showError } = useToast();
  return useCallback(
    (error: unknown) => {
      showError("Ошибка сохранения", formatApiErrorMessage(error));
    },
    [showError],
  );
}

export function useTermQuery() {
  const termId = useTermId();
  return $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/term",
    {
      params: { path: { term_id: termId } },
    },
  );
}

export function useCoursesQuery() {
  const termId = useTermId();
  return $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/courses",
    {
      params: { path: { term_id: termId } },
    },
  );
}

export function useRoomsQuery() {
  const termId = useTermId();
  return $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/rooms",
    {
      params: { path: { term_id: termId } },
    },
  );
}

export function useInstructorsQuery() {
  const termId = useTermId();
  return $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/instructors",
    {
      params: { path: { term_id: termId } },
    },
  );
}

export function useStudentGroupsQuery() {
  const termId = useTermId();
  return $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/student-groups",
    {
      params: { path: { term_id: termId } },
    },
  );
}

export function useConfig() {
  return useScheduleConfig();
}

export function ScheduleConfigStatus({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isPending, isError, error } = useScheduleConfig();
  if (isPending) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <span className="loading loading-spinner loading-lg" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="text-error flex min-h-0 flex-1 items-center justify-center p-8 text-sm">
        {formatApiErrorMessage(error)}
      </div>
    );
  }
  return children;
}

export function useScheduleConfig() {
  const termQuery = useTermQuery();
  const coursesQuery = useCoursesQuery();
  const roomsQuery = useRoomsQuery();
  const instructorsQuery = useInstructorsQuery();
  const studentGroupsQuery = useStudentGroupsQuery();
  const queryState = combineQueryState([
    termQuery,
    coursesQuery,
    roomsQuery,
    instructorsQuery,
    studentGroupsQuery,
  ]);

  const config = useMemo((): SchemaScheduleConfig | null => {
    if (!termQuery.data) return null;
    return buildScheduleConfig(
      termQuery.data,
      coursesQuery.data ?? [],
      roomsQuery.data ?? [],
      instructorsQuery.data ?? [],
      studentGroupsQuery.data ?? [],
    );
  }, [
    termQuery.data,
    coursesQuery.data,
    roomsQuery.data,
    instructorsQuery.data,
    studentGroupsQuery.data,
  ]);

  return {
    config,
    ...queryState,
  };
}

export function useRoom(roomId: string) {
  const termId = useTermId();
  const query = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/rooms",
    { params: { path: { term_id: termId } } },
    {
      select: (rooms) => {
        const roomIndex = rooms.findIndex((room) => room.id === roomId);
        return {
          room: roomIndex >= 0 ? rooms[roomIndex] : undefined,
          roomIndex,
        };
      },
    },
  );

  return {
    room: query.data?.room,
    roomIndex: query.data?.roomIndex ?? -1,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useCourse(courseIndex: number) {
  const termId = useTermId();
  const query = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/courses",
    { params: { path: { term_id: termId } } },
    {
      select: (courses) => ({
        course: courses[courseIndex],
        courseIndex,
        courseName: courses[courseIndex]?.name,
      }),
    },
  );

  return {
    course: query.data?.course,
    courseIndex: query.data?.courseIndex ?? courseIndex,
    courseName: query.data?.courseName,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useProgram(sectionCode: string, programIndex: number) {
  const query = useTermQuery();
  const program = useMemo(
    () =>
      query.data
        ? getProgramFromTerm(query.data, sectionCode, programIndex)
        : null,
    [query.data, sectionCode, programIndex],
  );

  return {
    program,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useTrack(
  sectionCode: string,
  programIndex: number,
  trackIndex: number,
) {
  const { program, isPending, isError, error } = useProgram(
    sectionCode,
    programIndex,
  );
  const track = useMemo(
    () => getNormalizedTrack(program, trackIndex),
    [program, trackIndex],
  );

  return {
    track,
    program,
    sectionCode,
    programIndex,
    trackIndex,
    isPending,
    isError,
    error,
  };
}

export function useStudentGroup(groupCode: string) {
  const termId = useTermId();
  const query = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/student-groups",
    { params: { path: { term_id: termId } } },
    {
      select: (groups) =>
        groups.find((group) => group.code === groupCode) ?? null,
    },
  );

  return {
    studentGroup: query.data,
    groupCode,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useInstructor(instructorIndex: number) {
  const termId = useTermId();
  const query = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/instructors",
    { params: { path: { term_id: termId } } },
    {
      select: (instructors) => ({
        instructor: instructors[instructorIndex],
        instructorIndex,
        instructorId: instructors[instructorIndex]?.id,
      }),
    },
  );

  return {
    instructor: query.data?.instructor,
    instructorIndex: query.data?.instructorIndex ?? instructorIndex,
    instructorId: query.data?.instructorId,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useSemesterSettings() {
  const query = useTermQuery();
  return {
    term: query.data,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  };
}

export function useUpdateTermMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "put",
    "/terms/{term_id}/schedule-config/term",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useUploadScheduleConfigYamlMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "put",
    "/terms/{term_id}/schedule-config/yaml",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useCreateRoomMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "post",
    "/terms/{term_id}/schedule-config/rooms",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useUpdateRoomMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "put",
    "/terms/{term_id}/schedule-config/rooms/{room_id}",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useDeleteRoomMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "delete",
    "/terms/{term_id}/schedule-config/rooms/{room_id}",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useCreateInstructorMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "post",
    "/terms/{term_id}/schedule-config/instructors",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useUpdateInstructorMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "put",
    "/terms/{term_id}/schedule-config/instructors/{instructor_id}",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useDeleteInstructorMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "delete",
    "/terms/{term_id}/schedule-config/instructors/{instructor_id}",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useCreateCourseMutation() {
  const invalidatePlacement = useInvalidatePlacement();
  const writeCourses = useCoursesCacheWrite();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "post",
    "/terms/{term_id}/schedule-config/courses",
    {
      onSuccess: (saved) => {
        writeCourses((prev) => (prev ? [...prev, saved] : [saved]));
        void invalidatePlacement();
      },
      onError,
    },
  );
}

export function useUpdateCourseMutation() {
  const invalidatePlacement = useInvalidatePlacement();
  const queryClient = useQueryClient();
  const termId = useTermId();
  const writeCourses = useCoursesCacheWrite();
  const onErrorToast = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "put",
    "/terms/{term_id}/schedule-config/courses/{course_name}",
    {
      onMutate: async (variables) => {
        const pathName = variables.params.path.course_name;
        const body = variables.body;
        const previous = queryClient.getQueryData<SchemaCourseConfig[]>(
          coursesQueryKey(termId),
        );
        // Apply optimistic data before cancelQueries yields, so a closing modal
        // cannot remount before the timetable sees the new course.
        writeCourses((prev) => replaceCourseInList(prev, pathName, body));
        await queryClient.cancelQueries({ queryKey: coursesQueryKey(termId) });
        return { previous };
      },
      onError: (error, _variables, context) => {
        if (context?.previous) {
          queryClient.setQueryData(coursesQueryKey(termId), context.previous);
        }
        onErrorToast(error);
      },
      onSuccess: (saved, variables) => {
        const pathName = variables.params.path.course_name;
        // Always merge the server course. Skipping this left the UI stuck when
        // the optimistic write was cancelled/raced and never rebuilt meetings.
        writeCourses((prev) => replaceCourseInList(prev, pathName, saved));
        void invalidatePlacement();
      },
    },
  );
}

export function useDeleteCourseMutation() {
  const invalidatePlacement = useInvalidatePlacement();
  const writeCourses = useCoursesCacheWrite();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "delete",
    "/terms/{term_id}/schedule-config/courses/{course_name}",
    {
      onSuccess: (_data, variables) => {
        const pathName = variables.params.path.course_name;
        writeCourses((prev) =>
          (prev ?? []).filter((course) => course.name !== pathName),
        );
        void invalidatePlacement();
      },
      onError,
    },
  );
}

export function useCreateStudentGroupMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "post",
    "/terms/{term_id}/schedule-config/student-groups",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useUpdateStudentGroupMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "put",
    "/terms/{term_id}/schedule-config/student-groups/{code}",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useDeleteStudentGroupMutation() {
  const invalidate = useScheduleConfigInvalidation();
  const onError = useScheduleConfigMutationToast();
  return $scheduleAssistant.useMutation(
    "delete",
    "/terms/{term_id}/schedule-config/student-groups/{code}",
    {
      onSuccess: invalidate,
      onError,
    },
  );
}

export function useUpdateProgramMutation(
  sectionCode: string,
  programIndex: number,
) {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const updateProgram = useCallback(
    (
      mutator: (program: SchemaSectionProgram) => void,
      options?: {
        onSuccess?: () => void;
        onError?: () => void;
      },
    ) => {
      if (!term) return;
      updateTerm(
        {
          params: { path: { term_id: termId } },
          body: mutateProgramInTerm(term, sectionCode, programIndex, mutator),
        },
        {
          onSuccess: options?.onSuccess,
          onError: options?.onError,
        },
      );
    },
    [programIndex, sectionCode, term, updateTerm, termId],
  );

  return { updateProgram, isPending, isError, error };
}

export function usePatchTermMutation() {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const patchTerm = useCallback(
    (patch: (current: SchemaTermConfig) => SchemaTermConfig) => {
      if (!term) return;
      updateTerm({ params: { path: { term_id: termId } }, body: patch(term) });
    },
    [term, updateTerm, termId],
  );

  return { patchTerm, isPending, isError, error };
}

export function usePatchRoomMutation(roomId: string) {
  const termId = useTermId();
  const { room } = useRoom(roomId);
  const { mutate, isPending, isError, error } = useUpdateRoomMutation();

  const patchRoom = useCallback(
    (patch: Partial<SchemaRoom>) => {
      if (!room) return;
      mutate({
        params: { path: { term_id: termId, room_id: roomId } },
        body: { ...room, ...patch },
      });
    },
    [mutate, room, roomId, termId],
  );

  return { patchRoom, isPending, isError, error };
}

export function usePatchInstructorMutation(instructorId: string | undefined) {
  const termId = useTermId();
  const { mutate, isPending, isError, error } = useUpdateInstructorMutation();
  const query = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/instructors",
    { params: { path: { term_id: termId } } },
    {
      enabled: !!instructorId,
      select: (instructors) =>
        instructors.find((instructor) => instructor.id === instructorId),
    },
  );

  const patchInstructor = useCallback(
    (patch: Partial<SchemaInstructor>) => {
      if (!instructorId || !query.data) return;
      mutate({
        params: { path: { term_id: termId, instructor_id: instructorId } },
        body: {
          ...query.data,
          ...patch,
        },
      });
    },
    [instructorId, mutate, query.data, termId],
  );

  return { patchInstructor, isPending, isError, error };
}

export function usePatchCourseMutation(courseName: string | undefined) {
  const termId = useTermId();
  const { mutate, isPending, isError, error } = useUpdateCourseMutation();
  const query = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/schedule-config/courses",
    { params: { path: { term_id: termId } } },
    {
      enabled: !!courseName,
      select: (courses) => courses.find((course) => course.name === courseName),
    },
  );

  const patchCourse = useCallback(
    (patch: Partial<SchemaCourseConfig>) => {
      if (!courseName || !query.data) return;
      mutate({
        params: { path: { term_id: termId, course_name: courseName } },
        body: { ...query.data, ...patch },
      });
    },
    [courseName, mutate, query.data, termId],
  );

  return { patchCourse, isPending, isError, error };
}

export function usePatchStudentGroupMutation(groupCode: string) {
  const termId = useTermId();
  const { studentGroup } = useStudentGroup(groupCode);
  const { mutate, isPending, isError, error } = useUpdateStudentGroupMutation();

  const patchStudentGroup = useCallback(
    (patch: Partial<SchemaStudentsGroups>) => {
      if (!studentGroup) return;
      mutate({
        params: { path: { term_id: termId, code: groupCode } },
        body: { ...studentGroup, ...patch },
      });
    },
    [groupCode, mutate, studentGroup, termId],
  );

  return { patchStudentGroup, isPending, isError, error };
}

function courseReferencesStudentGroup(
  course: SchemaCourseConfig,
  groupCode: string,
): boolean {
  for (const component of course.components) {
    if (component.audience.includes(groupCode)) return true;
    for (const series of component.sessions ?? []) {
      if (series.audience.includes(groupCode)) return true;
    }
  }
  return false;
}

export function useAddProgramToSection() {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const addProgram = useCallback(
    (
      sectionCode: string,
      program: SchemaSectionProgram,
      options?: { onSuccess?: () => void },
    ) => {
      if (!term) return;
      const nextTerm = structuredClone(term);
      const section = (nextTerm.sections ?? []).find(
        (candidate) => candidate.code === sectionCode,
      );
      if (!section) return;
      section.programs.push(program);
      updateTerm(
        { params: { path: { term_id: termId } }, body: nextTerm },
        { onSuccess: () => options?.onSuccess?.() },
      );
    },
    [term, updateTerm, termId],
  );

  return { addProgram, isPending, isError, error };
}

export function useAddSection() {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const addSection = useCallback(
    (
      section: { code: string; name: string; name_ru: string },
      onSuccess?: () => void,
    ) => {
      if (!term) return;
      const code = section.code.trim();
      const name = section.name.trim();
      const nameRu = section.name_ru.trim();
      if (!code || !name) return;
      if ((term.sections ?? []).some((candidate) => candidate.code === code))
        return;
      const nextTerm = structuredClone(term);
      nextTerm.sections = [
        ...(nextTerm.sections ?? []),
        { code, name, name_ru: nameRu || null, programs: [] },
      ];
      updateTerm(
        { params: { path: { term_id: termId } }, body: nextTerm },
        {
          onSuccess: () => {
            onSuccess?.();
          },
        },
      );
    },
    [term, updateTerm, termId],
  );

  return { addSection, isPending, isError, error };
}

export function useDeleteSection() {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const deleteSection = useCallback(
    (sectionCode: string, onSuccess?: () => void) => {
      if (!term) return;
      const code = sectionCode.trim();
      if (!code) return;
      const section = (term.sections ?? []).find(
        (candidate) => candidate.code === code,
      );
      if (!section) return;
      if ((section.programs ?? []).length > 0) return;
      const nextTerm = structuredClone(term);
      nextTerm.sections = (nextTerm.sections ?? []).filter(
        (candidate) => candidate.code !== code,
      );
      updateTerm(
        { params: { path: { term_id: termId } }, body: nextTerm },
        {
          onSuccess: () => {
            onSuccess?.();
          },
        },
      );
    },
    [term, updateTerm, termId],
  );

  return { deleteSection, isPending, isError, error };
}

export function useDeleteProgramFromSection(
  sectionCode: string,
  programIndex: number,
) {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const deleteProgram = useCallback(() => {
    if (!term) return;
    const nextTerm = structuredClone(term);
    const section = (nextTerm.sections ?? []).find(
      (candidate) => candidate.code === sectionCode,
    );
    if (!section?.programs?.[programIndex]) return;
    section.programs.splice(programIndex, 1);
    updateTerm({ params: { path: { term_id: termId } }, body: nextTerm });
  }, [programIndex, sectionCode, term, updateTerm, termId]);

  return { deleteProgram, isPending, isError, error };
}

export function useMoveProgramInSection(sectionCode: string) {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const {
    mutate: updateTerm,
    isPending,
    isError,
    error,
  } = useUpdateTermMutation();

  const moveProgram = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!term || fromIndex === toIndex) return;
      const nextTerm = structuredClone(term);
      const section = (nextTerm.sections ?? []).find(
        (candidate) => candidate.code === sectionCode,
      );
      if (!section?.programs) return;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= section.programs.length ||
        toIndex >= section.programs.length
      )
        return;
      const [moved] = section.programs.splice(fromIndex, 1);
      section.programs.splice(toIndex, 0, moved);
      updateTerm({ params: { path: { term_id: termId } }, body: nextTerm });
    },
    [sectionCode, term, updateTerm, termId],
  );

  return { moveProgram, isPending, isError, error };
}

export function useRenameStudentGroup() {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const { data: courses } = useCoursesQuery();
  const { data: studentGroups } = useStudentGroupsQuery();
  const {
    mutateAsync: updateStudentGroup,
    isPending,
    isError,
    error,
  } = useUpdateStudentGroupMutation();
  const { mutateAsync: updateCourse } = useUpdateCourseMutation();
  const { mutateAsync: updateTerm } = useUpdateTermMutation();

  const renameStudentGroup = useCallback(
    async (oldCode: string, newCode: string) => {
      if (!term || !courses || !studentGroups || oldCode === newCode) return;
      if (studentGroups.some((group) => group.code === newCode)) return;
      const group = studentGroups.find(
        (candidate) => candidate.code === oldCode,
      );
      if (!group) return;

      await updateStudentGroup({
        params: { path: { term_id: termId, code: oldCode } },
        body: { ...group, code: newCode },
      });

      for (const course of courses) {
        if (!courseReferencesStudentGroup(course, oldCode)) continue;
        const [updatedCourse] = renameStudentGroupInCourses(
          [course],
          oldCode,
          newCode,
        );
        await updateCourse({
          params: { path: { term_id: termId, course_name: course.name } },
          body: updatedCourse,
        });
      }

      await updateTerm({
        params: { path: { term_id: termId } },
        body: renameStudentGroupInTerm(term, oldCode, newCode),
      });
    },
    [
      courses,
      studentGroups,
      term,
      updateCourse,
      updateStudentGroup,
      updateTerm,
      termId,
    ],
  );

  return { renameStudentGroup, isPending, isError, error };
}

export function useDeleteStudentGroupCascade() {
  const termId = useTermId();
  const { data: term } = useTermQuery();
  const { data: courses } = useCoursesQuery();
  const {
    mutateAsync: deleteStudentGroup,
    isPending,
    isError,
    error,
  } = useDeleteStudentGroupMutation();
  const { mutateAsync: updateCourse } = useUpdateCourseMutation();
  const { mutateAsync: updateTerm } = useUpdateTermMutation();

  const deleteStudentGroupCascade = useCallback(
    async (groupCode: string) => {
      if (!term || !courses) return;

      await updateTerm({
        params: { path: { term_id: termId } },
        body: deleteStudentGroupFromTerm(term, groupCode),
      });

      for (const course of courses) {
        if (!courseReferencesStudentGroup(course, groupCode)) continue;
        const [updatedCourse] = deleteStudentGroupFromCourses(
          [course],
          groupCode,
        );
        await updateCourse({
          params: { path: { term_id: termId, course_name: course.name } },
          body: updatedCourse,
        });
      }

      await deleteStudentGroup({
        params: { path: { term_id: termId, code: groupCode } },
      });
    },
    [courses, deleteStudentGroup, term, termId, updateCourse, updateTerm],
  );

  return { deleteStudentGroupCascade, isPending, isError, error };
}
