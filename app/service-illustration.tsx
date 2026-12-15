import type { CSSProperties } from "react";
import type { PricingCard } from "./pricing-data";
import styles from "./service-illustration.module.css";

type Category = PricingCard["kind"];
type Shape = "frame" | "panel" | "disc" | "dot" | "line" | "play" | "pause" | "portrait" | "corners" | "ridge" | "needle" | "guide";
type Motion = "lift" | "float" | "separate" | "draw" | "focus" | "sweep" | "scan" | "pulse" | "stage" | "seek";
type Part = {
  shape: Shape;
  x: number;
  y: number;
  width: number;
  height: number;
  motion?: Motion;
  accent?: boolean;
  panel?: boolean;
};

function piece(shape: Shape, x: number, y: number, width: number, height: number, motion?: Motion, accent = false): Part {
  return { shape, x, y, width, height, motion, accent };
}

const serviceArt = {
  package: [
    piece("frame", 72, 28, 256, 91), piece("line", 95, 55, 71, 3, "draw"),
    piece("line", 95, 74, 112, 3, "draw"), piece("dot", 294, 47, 7, 7, "pulse", true),
    piece("panel", 72, 137, 75, 33, "lift", true), piece("panel", 163, 137, 75, 33, "lift", true),
    piece("panel", 253, 137, 75, 33, "lift", true),
  ],
  offline: [
    piece("frame", 72, 29, 256, 141), piece("disc", 166, 66, 68, 68, "focus", true),
    piece("line", 185, 98, 30, 3, "pulse", true),
  ],
  twitchBanner: [
    piece("frame", 39, 49, 322, 102), piece("line", 63, 79, 72, 3, "draw"),
    piece("line", 63, 105, 114, 3, "draw"), piece("ridge", 206, 67, 129, 83, "float", true),
  ],
  profile: [
    piece("frame", 66, 25, 268, 150), piece("line", 66, 57, 268, 1),
    piece("dot", 87, 39, 8, 8), piece("dot", 102, 39, 8, 8), piece("dot", 117, 39, 8, 8),
    piece("panel", 87, 75, 81, 76, "float", true), piece("ridge", 94, 98, 68, 43, "lift", true),
    piece("line", 191, 83, 114, 3, "draw"), piece("line", 191, 103, 88, 3, "draw"),
    piece("panel", 191, 128, 62, 16, "draw", true),
  ],
  overlay: [
    piece("frame", 58, 32, 284, 137), piece("corners", 79, 51, 242, 98),
    piece("panel", 81, 116, 121, 24, "draw", true), piece("line", 94, 126, 54, 2, "draw", true),
    piece("dot", 297, 59, 10, 10, "pulse", true),
  ],
  transition: [
    piece("frame", 57, 34, 286, 132), piece("ridge", 76, 74, 111, 70),
    piece("line", 218, 66, 85, 3, "draw"), piece("line", 218, 95, 63, 3, "draw"),
    piece("panel", 58, 35, 150, 130, "sweep", true), piece("needle", 185, 30, 4, 140, "scan", true),
  ],
  scenes: [
    piece("frame", 35, 62, 100, 76), piece("frame", 150, 62, 100, 76), piece("frame", 265, 62, 100, 76),
    piece("frame", 35, 62, 100, 76, "stage", true), piece("play", 74, 86, 25, 27, "focus"),
    piece("panel", 189, 88, 22, 23), piece("pause", 301, 86, 28, 27),
  ],
  socialBanner: [
    piece("frame", 32, 47, 336, 106), piece("corners", 51, 56, 298, 88, "focus", true),
    piece("line", 69, 80, 87, 3, "draw"), piece("line", 69, 101, 109, 3, "draw"),
    piece("ridge", 211, 66, 113, 70, "float", true), piece("guide", 327, 59, 1, 78),
  ],
  socialPreview: [
    piece("frame", 63, 28, 274, 144), piece("line", 63, 138, 274, 1),
    piece("play", 182, 63, 39, 45, "focus", true), piece("line", 65, 138, 260, 3, "draw", true),
    piece("dot", 88, 135, 8, 8, "seek", true), piece("line", 81, 153, 44, 2),
  ],
  socialAvatar: [
    piece("frame", 122, 22, 156, 156), piece("disc", 144, 44, 112, 112),
    piece("portrait", 170, 61, 60, 76), piece("corners", 140, 40, 120, 120, "focus", true),
  ],
  universalAvatar: [
    piece("frame", 51, 60, 77, 82, "separate"), piece("frame", 272, 60, 77, 82, "float"),
    piece("frame", 126, 30, 148, 143), piece("disc", 150, 51, 100, 100),
    piece("portrait", 175, 68, 50, 65, "focus", true),
    piece("dot", 299, 95, 21, 21), piece("panel", 75, 90, 29, 25, "pulse", true),
  ],
  thumbnail: [
    piece("frame", 65, 23, 270, 154), piece("panel", 84, 43, 102, 112, "float", true),
    piece("disc", 109, 66, 49, 49, "focus"), piece("line", 207, 63, 100, 3, "draw"),
    piece("line", 207, 85, 77, 3, "draw"), piece("panel", 208, 112, 91, 25, "draw", true),
  ],
  photo: [
    piece("frame", 67, 32, 266, 136), piece("ridge", 88, 74, 220, 72),
    piece("disc", 136, 60, 26, 26, "pulse", true), piece("corners", 83, 45, 234, 112, "focus", true),
  ],
  edit: [
    piece("frame", 49, 38, 302, 130), piece("line", 49, 64, 302, 1),
    piece("panel", 67, 81, 77, 24), piece("panel", 151, 81, 94, 24, "pulse", true), piece("panel", 251, 81, 79, 24),
    piece("panel", 99, 125, 196, 19, "draw", true), piece("needle", 147, 32, 4, 142, "scan", true),
  ],
} satisfies Record<string, Part[]>;

const defaultArtwork = {
  twitch: "package",
  steam: "profile",
  obs: "overlay",
  social: "socialBanner",
  other: "thumbnail",
} as const satisfies Record<Exclude<Category, "panels">, keyof typeof serviceArt>;

function panels(count: number) {
  const columns = Math.min(5, count);
  const rows = Math.ceil(count / columns);
  return Array.from({ length: count }, (_, index): Part => ({
    ...piece("panel", 176 + (index % columns - (columns - 1) / 2) * 60,
      76 + (Math.floor(index / columns) - (rows - 1) / 2) * 60, 48, 48, "lift", true),
    panel: true,
  }));
}

function selectArt(kind: Category, name: string): { id: string; parts: Part[] } {
  const label = name.toLowerCase();
  if (kind === "panels") {
    const count = Number(label.match(/(?:^|\s)(10|5|3)(?=\s|$)/)?.[1]) || 1;
    return { id: `panel-${count}`, parts: panels(count) };
  }

  let scene: keyof typeof serviceArt | undefined;
  if (kind === "twitch") {
    if (label.includes("офлайн")) scene = "offline";
    else if (label.includes("баннер") || label.includes("обложк")) scene = "twitchBanner";
    else if (label.includes("комплект")) scene = "package";
  } else if (kind === "steam") scene = "profile";
  else if (kind === "obs") {
    scene = label.includes("переход") ? "transition" : label.includes("сцен") ? "scenes" : "overlay";
  } else if (kind === "social" && /баннер|обложк/.test(label)) scene = "socialBanner";
  if (!scene && label.includes("аватар")) scene = kind === "social" ? "socialAvatar" : "universalAvatar";
  if (!scene && label.includes("превью")) scene = kind === "social" ? "socialPreview" : "thumbnail";
  if (!scene && label.includes("фото")) scene = "photo";
  if (!scene && /монтаж|видео/.test(label)) scene = "edit";

  const id = scene ?? defaultArtwork[kind];
  return { id, parts: serviceArt[id] };
}

export function ServiceIllustration({ kind, name }: { kind: Category; name: string }) {
  const { id, parts } = selectArt(kind, name);
  return <div className={styles.illustration} aria-hidden="true">
    <div className={styles.scene} data-artwork={id}>
      {parts.map(({ shape, x, y, width, height, motion, accent, panel }, index) => {
        const geometry = {
          left: `${x / 4}%`, top: `${y / 2}%`, width: `${width / 4}%`, height: `${height / 2}%`,
          "--delay": `${index * 15}ms`,
        } as CSSProperties;
        return <span key={index} className={styles.piece} data-shape={shape} data-motion={motion}
          data-accent={accent || undefined} data-panel={panel || undefined} style={geometry} />;
      })}
    </div>
  </div>;
}
