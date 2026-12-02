import { http, HttpResponse } from "msw";
import type { SchemaArea, SchemaScene } from "../../../src/api/maps/types.ts";
import { apiUrls } from "../../env.ts";
import { api } from "../http.ts";

type Room = {
  id: string;
  title: string;
  ruTitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

function floorRooms(floor: number): Room[] {
  const rooms: Room[] = [];
  const names = [
    "Lecture hall",
    "Lab",
    "Seminar room",
    "Lab",
    "Lab",
    "Lecture hall",
  ];
  const ruNames = [
    "Лекционная",
    "Лаборатория",
    "Семинарская",
    "Лаборатория",
    "Лаборатория",
    "Лекционная",
  ];
  for (let index = 0; index < 6; index++) {
    const number = `${floor}0${index + 1}`;
    rooms.push({
      id: `room-${number}`,
      title: `${number} — ${names[index]}`,
      ruTitle: `${number} — ${ruNames[index]}`,
      x: 100 + index * 400,
      y: index % 2 === 0 ? 200 : 1000,
      w: 340,
      h: 600,
    });
  }
  return rooms;
}

function floorSvg(rooms: Room[]) {
  const shapes = rooms
    .map(
      (room) =>
        `<rect id="${room.id}" x="${room.x}" y="${room.y}" width="${room.w}" height="${room.h}" rx="12" fill="#e9e2f7" stroke="#6b4fa8" stroke-width="6"/>` +
        `<text x="${room.x + room.w / 2}" y="${room.y + room.h / 2}" font-size="64" text-anchor="middle" fill="#3b2a63">${room.title.split(" ")[0]}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-115.31 -100 2677.53 1893.18">
<rect x="0" y="0" width="2500" height="1700" rx="24" fill="#f7f5fb" stroke="#6b4fa8" stroke-width="10"/>
<rect x="60" y="850" width="2380" height="120" fill="#ffffff" stroke="#b9a8de" stroke-width="4"/>
${shapes}</svg>`;
}

function area(room: Room, extra: Partial<SchemaArea> = {}): SchemaArea {
  return {
    svg_polygon_id: room.id,
    title: room.title,
    ru_title: room.ruTitle,
    legend_id: null,
    description: null,
    people: [],
    prioritized: false,
    room_booking_id: null,
    scene_pointer: null,
    ...extra,
  };
}

const floors = [1, 2, 3].map((floor) => ({ floor, rooms: floorRooms(floor) }));

export const scenes: SchemaScene[] = floors.map(({ floor, rooms }) => ({
  scene_id: `university-floor-${floor}`,
  title: `University, floor ${floor}`,
  ru_title: `Университет, этаж ${floor}`,
  svg_file: `university-floor-${floor}.svg`,
  areas: rooms.map((room, index) =>
    area(room, {
      prioritized: index === 0,
      room_booking_id: floor === 3 && index === 2 ? "room-303" : null,
      people: index === 1 ? ["Prof. Ivanov"] : [],
      description: index === 0 ? "Main lecture hall of the floor" : null,
    }),
  ),
  geo_reference: null,
}));

export function mapsHandlers() {
  return [
    api.maps.get("/scenes/", ({ response }) => response(200).json(scenes)),
    api.maps.get("/scenes/areas/search", ({ query, response }) => {
      const text = query.get("query").toLowerCase();
      const results = scenes.flatMap((scene) =>
        (scene.areas ?? []).flatMap((item, areaIndex) =>
          text &&
          (item.room_booking_id === text ||
            item.title?.toLowerCase().includes(text))
            ? [{ scene_id: scene.scene_id, area: item, area_index: areaIndex }]
            : [],
        ),
      );
      return response(200).json(results);
    }),
    http.get(`${apiUrls.maps}/static/:file`, ({ params }) => {
      const floor = floors.find(
        (item) => `university-floor-${item.floor}.svg` === params.file,
      );
      if (!floor) return new HttpResponse(null, { status: 404 });
      return new HttpResponse(floorSvg(floor.rooms), {
        headers: { "Content-Type": "image/svg+xml" },
      });
    }),
  ];
}
