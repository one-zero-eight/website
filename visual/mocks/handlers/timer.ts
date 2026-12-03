import {
  type SchemaViewTimer,
  TimerPermission,
  TimerUserType,
} from "../../../src/api/timer/types.ts";
import type { Persona } from "../../personas.ts";
import { ids } from "../data/ids.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { api } from "../http.ts";
import { notAuthenticated } from "./common.ts";

const timer: SchemaViewTimer = {
  id: ids.timerId,
  title: "Project demo",
  start_time: "2026-10-14T09:00:00+03:00",
  end_time: "2026-10-14T15:00:00+03:00",
  created_at: "2026-10-14T08:30:00+03:00",
  updated_at: "2026-10-14T08:30:00+03:00",
  checkpoints: [
    { title: "Team check-in", time: "2026-10-14T10:00:00+03:00" },
    { title: "Prototype review", time: "2026-10-14T11:30:00+03:00" },
    { title: "Demo rehearsal", time: "2026-10-14T13:00:00+03:00" },
  ],
  participants: [
    {
      user_id: MY_ACCOUNT_ID,
      joined_at: "2026-10-14T08:30:00+03:00",
      permissions: [
        TimerPermission.update,
        TimerPermission.delete,
        TimerPermission.invite,
      ],
      user_type: TimerUserType.creator,
    },
  ],
};

export function timerHandlers(persona: Persona) {
  return [
    api.timer.get("/timers", ({ response }) =>
      persona.account ? response(200).json([timer]) : notAuthenticated(),
    ),
  ];
}
