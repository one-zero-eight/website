import { searchTypes } from "@/api/search";

// The value a field shows: the user's edit, else what the assistant proposed
export function fieldValue(
  values: Record<string, string> | undefined,
  field: searchTypes.SchemaAskField,
): string {
  return values?.[field.name] ?? field.value;
}

// A required field still empty: the approval cannot be confirmed yet
export function incomplete(
  approval: searchTypes.SchemaAskApproval,
  values: Record<number, Record<string, string>>,
): boolean {
  return approval.actions.some((action, index) =>
    action.fields.some(
      (field) => field.required && !fieldValue(values[index], field).trim(),
    ),
  );
}
