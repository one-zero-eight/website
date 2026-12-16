import {
  AnswerSourceKind,
  SourceTopicViewMode,
  SourceViewDefault_mode,
  SourceViewPlatform,
  type SchemaAskChat,
  type SchemaAskChatHistory,
} from "../../../src/api/search/types.ts";
import type { components as McpGrantComponents } from "../../../src/api/search/mcp-grants.gen.ts";
import { http, HttpResponse } from "msw";
import { apiUrls } from "../../env.ts";
import type { Persona } from "../../personas.ts";
import { buildIcs } from "../data/ics.ts";
import { ids } from "../data/ids.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { api } from "../http.ts";
import { emptyResponse, notAuthenticated, notFound } from "./common.ts";

const chats: SchemaAskChat[] = [
  {
    chat_id: ids.askChatId,
    title: "How to get a dorm room for the spring semester",
    created_at: "2026-10-13T18:20:00Z",
    updated_at: "2026-10-13T18:21:30Z",
    answer_count: 1,
    answering: false,
  },
  {
    chat_id: "chat-sport-hours",
    title: "Sport hours for the elective",
    created_at: "2026-10-10T08:00:00Z",
    updated_at: "2026-10-10T08:02:00Z",
    answer_count: 3,
    answering: false,
  },
  {
    chat_id: "chat-library",
    title: "Режим работы библиотеки в праздники",
    created_at: "2026-09-29T12:00:00Z",
    updated_at: "2026-09-29T12:01:00Z",
    answer_count: 1,
    answering: false,
  },
];

const chatHistory: SchemaAskChatHistory = {
  ...chats[0],
  asking: [],
  waiting: null,
  answers: [
    {
      query: "How do I get a dorm room for the spring semester?",
      answer: [
        "To get a dorm room for the spring semester:",
        "",
        "1. **Submit an application** in the Student Affairs portal before **November 15** [1].",
        "2. Pay the deposit within 5 working days after the approval [2].",
        "3. Pick up the key card at the reception of the building you were assigned to.",
        "",
        "Rooms are distributed by priority: first-year students and students from other cities go first [1].",
      ].join("\n"),
      chat_id: ids.askChatId,
      ask_query_id: "query-dorm-1",
      attachments: [],
      signup_offers: [],
      calendar_events: [],
      messages: [],
      feedback: null,
      sources: [
        {
          number: 1,
          title: "Regulations on the student dormitories",
          url: "https://eduwiki.innopolis.university/index.php/Dormitories",
          kind: AnswerSourceKind.official_document,
          clauses: ["4.2", "4.3"],
          official: true,
        },
        {
          number: 2,
          title: "Dorm deposit and payment",
          url: "https://campuslife.innopolis.ru/dorms",
          kind: AnswerSourceKind.website,
          official: false,
        },
      ],
    },
  ],
};

const mcpGrants: McpGrantComponents["schemas"]["McpGrant"][] = [
  {
    id: "visual-mcp-grant",
    client_id: "https://claude.ai/oauth/client.json",
    client_name: "Claude",
    verified_client_host: "claude.ai",
    created_at: 1_790_000_000,
    expires_at: 1_810_000_000,
  },
];

export function searchHandlers(persona: Persona) {
  const signedIn = !!persona.account;
  const grants = [...mcpGrants];
  return [
    api.search.get("/mcp-oauth/grants", ({ response }) =>
      signedIn ? response(200).json(grants) : notAuthenticated(),
    ),
    api.search.delete("/mcp-oauth/grants/{grant_id}", ({ params }) => {
      if (!signedIn) return notAuthenticated();
      const index = grants.findIndex((grant) => grant.id === params.grant_id);
      if (index === -1) return notFound();
      grants.splice(index, 1);
      return emptyResponse(204);
    }),
    api.search.get("/ask/chats", ({ response }) =>
      signedIn ? response(200).json(chats) : notAuthenticated(),
    ),
    api.search.get("/ask/chats/{chat_id}", ({ params, response }) => {
      if (!signedIn) return notAuthenticated();
      if (params.chat_id !== chatHistory.chat_id) return notFound();
      return response(200).json(chatHistory);
    }),
    api.search.get("/ask/pause", ({ response }) =>
      response(200).json({ paused_until: null }),
    ),
    api.search.get("/users/my-calendar/export-key", ({ response }) =>
      response(200).json({ access_key: null }),
    ),
    http.get(
      `${apiUrls.search}/users/my-calendar.ics`,
      () =>
        new HttpResponse(
          buildIcs("catix", [
            {
              uid: "catix-dorm-deadline@innohassle",
              summary: "Dorm application deadline",
              start: "2026-11-15T23:00",
              end: "2026-11-15T23:59",
            },
          ]),
          { headers: { "Content-Type": "text/calendar; charset=utf-8" } },
        ),
    ),
    api.search.get("/sources", ({ response }) =>
      response(200).json({
        verified_groups: ["B24-CSE-01"],
        sources: [
          {
            chat_id: "tg-dorms",
            title: "Innopolis Dorms",
            group_codes: ["all"],
            platform: SourceViewPlatform.telegram,
            link: "https://t.me/innopolis_dorms",
            forum: false,
            default_mode: SourceViewDefault_mode.store,
            topics: [],
            has_stored_messages: true,
          },
          {
            chat_id: "tg-b24-cse-01",
            title: "B24-CSE-01 group chat",
            group_codes: ["B24-CSE-01"],
            platform: SourceViewPlatform.telegram,
            link: null,
            forum: true,
            default_mode: SourceViewDefault_mode.search,
            topics: [
              {
                topic_id: "1",
                title: "Announcements",
                mode: SourceTopicViewMode.store,
              },
              {
                topic_id: "2",
                title: "Homework",
                mode: SourceTopicViewMode.search,
              },
            ],
            has_stored_messages: true,
          },
          {
            chat_id: "max-student-council",
            title: "Студсовет",
            group_codes: ["all"],
            platform: SourceViewPlatform.max,
            link: null,
            forum: false,
            default_mode: SourceViewDefault_mode.store,
            topics: [],
            has_stored_messages: false,
          },
        ],
      }),
    ),

    // Admin
    api.search.get("/admin/me", ({ response }) =>
      signedIn
        ? response(200).json({
            innohassle_id: MY_ACCOUNT_ID,
            is_admin: persona.catix.admin,
          })
        : notAuthenticated(),
    ),
    api.search.get("/admin/chats", ({ response }) =>
      response(200).json({
        max_account: {
          online: true,
          catalog_status: "ok",
          catalog_error: null,
        },
        chats: [
          {
            platform: "telegram",
            chat_id: ids.telegramChatId,
            title: "B24-CSE-01 group chat",
            group_codes: ["B24-CSE-01"],
            official: true,
            connected: true,
            forum: true,
            bot_in: true,
            search_only: false,
            raw_chat_id: null,
            access: null,
            history_status: null,
          },
          {
            platform: "telegram",
            chat_id: "-1009876543210",
            title: "Innopolis Dorms",
            group_codes: ["all"],
            official: false,
            connected: true,
            forum: false,
            bot_in: false,
            search_only: true,
            raw_chat_id: null,
            access: null,
            history_status: null,
          },
          {
            platform: "telegram",
            chat_id: "-1001111111111",
            title: "Operating Systems 2026",
            group_codes: ["all"],
            official: false,
            connected: false,
            forum: false,
            bot_in: false,
            search_only: false,
            raw_chat_id: null,
            access: null,
            history_status: null,
          },
          {
            platform: "max",
            chat_id: ids.maxChatId,
            title: "Студсовет",
            group_codes: ["all"],
            official: true,
            connected: false,
            forum: false,
            bot_in: false,
            search_only: false,
            raw_chat_id: "72000000001",
            access: "member",
            history_status: "done",
          },
        ],
      }),
    ),
    api.search.get("/admin/groups", ({ response }) =>
      response(200).json([
        "B24-CSE-01",
        "B24-CSE-02",
        "B23-DSAI-01",
        "M24-SE-01",
      ]),
    ),
    api.search.get("/admin/chat-proposals", ({ response }) =>
      response(200).json({
        total: 2,
        items: [
          {
            link: "https://t.me/+abcDEF123",
            platform: "telegram",
            courses: ["Operating Systems", "Computer Architecture"],
            finders: 2,
            study_groups: ["B24-CSE-01", "B24-CSE-02"],
            found_at: "2026-10-12T14:00:00Z",
            match_chat_id: "-1001111111111",
          },
          {
            link: "https://t.me/+xyzUVW789",
            platform: "telegram",
            courses: ["Философия"],
            finders: 1,
            study_groups: ["B23-DSAI-01"],
            found_at: "2026-10-11T09:30:00Z",
            match_chat_id: null,
          },
        ],
      }),
    ),
    api.search.post("/admin/chat-proposals/dismiss", () => emptyResponse(204)),
    api.search.get("/admin/abuse", ({ response }) =>
      response(200).json({
        window_hours: 24,
        warn_at: 3,
        pause_at: 5,
        users: [
          { user_key: "tg:100001", strikes: 4, pauses: 0, paused_until: null },
          {
            user_key: "inh:65f6ef2847289ea084820003",
            strikes: 6,
            pauses: 1,
            paused_until: "2026-10-15T10:30:00Z",
          },
        ],
      }),
    ),
    api.search.get("/admin/admins", ({ response }) =>
      response(200).json([
        {
          innohassle_id: MY_ACCOUNT_ID,
          email: "a.admin@innopolis.university",
          telegram_id: 123456789,
          fixed: true,
          added_at: null,
        },
        {
          innohassle_id: "65f6ef2847289ea084820001",
          email: "t.khasanov@innopolis.university",
          telegram_id: 100001,
          fixed: false,
          added_at: "2026-09-02T10:00:00Z",
        },
      ]),
    ),
    api.search.get("/admin/telegram/chats/{chat_id}", ({ response }) =>
      response(200).json({
        chat_id: ids.telegramChatId,
        title: "B24-CSE-01 group chat",
        username: null,
        forum: true,
        bot_only: false,
        bot_in: true,
        listened: true,
        reader: "auto",
        group_codes: ["B24-CSE-01"],
        official: true,
        default_mode: "search",
        topics: [
          { topic_id: 1, title: "Announcements", closed: false, mode: "store" },
          { topic_id: 2, title: "Homework", closed: false, mode: "search" },
          { topic_id: 3, title: "Flood", closed: true, mode: "off" },
        ],
        message_count: 18234,
      }),
    ),
    api.search.get("/admin/max/{chat_id}", ({ response }) =>
      response(200).json({
        chat_id: ids.maxChatId,
        raw_chat_id: "72000000001",
        title: "Студсовет",
        group_codes: ["all"],
        enabled: true,
        access: "member",
        history_status: "done",
        catchup_status: "idle",
        last_error: null,
        legacy_chat_id: null,
        official: true,
        config_version: 3,
        generation: 2,
        message_count: 1520,
        legacy_candidates: [],
      }),
    ),
  ];
}
