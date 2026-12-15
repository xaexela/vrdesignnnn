export const workLabels = {
  lennypai: "Офлайн-экран Lennypai",
  "virtux-banner": "Баннер vr_virtux",
  "vr-avatar": "Аватар VR Design",
  stilsus: "Витрина Stilsus",
  "2ddch-header": "Шапка 2DDCH",
  "streamer-avatar": "Аватар стримера",
  "virtux-offline": "Офлайн-экран vr_virtux",
  virtux: "Шапка Virtux",
  "youtube-cover": "Обложка YouTube",
  ashley: "Витрина Ashley",
  "xaexela-alt": "Xaexela, вариант 2",
  "2ddch-panels": "Панели 2DDCH",
  xaexela: "Xaexela",
  "osu-meetup": "Графика osu! Meetup",
  "ashley-guide": "Руководство Ashley",
  "paid-edit": "Paid’s edit",
  hype: "Графика Hype",
} as const;

export type WorkId = keyof typeof workLabels;

export const workIds = Object.keys(workLabels) as WorkId[];

export const galleryLanes = ([
  { field: "lane1", start: 3, stride: 5, speed: 26 },
  { field: "lane2", start: 8, stride: 9, speed: -20 },
  { field: "lane3", start: 1, stride: 13, speed: 29 },
  { field: "lane4", start: 7, stride: 6, speed: -23 },
  { field: "lane5", start: 11, stride: 7, speed: 24 },
] as const).map(({ field, start, stride, speed }) => ({
  field,
  speed,
  works: workIds.map((_, index) => workIds[(start + index * stride) % workIds.length]),
}));

type GalleryLane = (typeof galleryLanes)[number]["field"];

export type GalleryOrder = Partial<Record<GalleryLane, readonly WorkId[]>>;

export function readGalleryLane(rows: unknown): WorkId[] | undefined {
  if (!Array.isArray(rows) || rows.length !== workIds.length) return;

  const works = new Set<WorkId>();
  for (const row of rows) {
    if (!row || typeof row.work !== "string" || !Object.hasOwn(workLabels, row.work)) return;
    works.add(row.work as WorkId);
  }

  if (works.size === workIds.length) return [...works];
}
