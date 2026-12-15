"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AmbientLight } from "./ambient-light";

const size = 440;
const radius = size / 2 - 2;
const lightSteps = 511;
const lightSlopeX = .89;
const lightSlopeY = .456;
const lightSlopeLength = Math.hypot(lightSlopeX, lightSlopeY);
const fullLightDepth = Math.cos(.22);
const crescentLightDepth = Math.cos(2.06);
const introDuration = 1250;
const introScale = .9;
const introBlur = 100;
const colorDuration = 460;
type Pigment = readonly [number, number, number];
const neutral: Pigment = [1, 1, 1];
const introStyle = {
  "--intro-duration": `${introDuration}ms`,
} as CSSProperties;

function smooth(value: number) {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function lookupIndex(value: number) {
  return Math.max(0, Math.min(lightSteps, Math.round(value * lightSteps)));
}

function grainByte(index: number) {
  const seed = Math.imul(index + 359, 2654435761);
  const scrambled = Math.imul(seed ^ (seed >>> 15), 2246822519);
  return (scrambled ^ (scrambled >>> 13)) & 255;
}

function makeTextureField(spacing: number, seed: number) {
  const columns = Math.ceil(size / spacing) + 1;
  const samples = Float32Array.from({ length: columns * columns }, (_, index) => grainByte(index + seed) / 255 - .5);

  return (column: number, row: number) => {
    const x = column / spacing;
    const y = row / spacing;
    const left = Math.floor(x);
    const top = Math.floor(y);
    const across = smooth(x - left);
    const down = smooth(y - top);
    const first = top * columns + left;
    const second = first + columns;
    const upper = samples[first] + (samples[first + 1] - samples[first]) * across;
    const lower = samples[second] + (samples[second + 1] - samples[second]) * across;
    return upper + (lower - upper) * down;
  };
}

function makeGrain() {
  const grain = document.createElement("canvas");
  grain.width = grain.height = 128;
  const context = grain.getContext("2d");
  if (!context) return "none";

  const noise = context.createImageData(128, 128);
  for (let pixel = 0; pixel < noise.data.length; pixel += 4) {
    const value = grainByte(pixel);
    const tone = value < 128 ? 0 : 208;
    noise.data[pixel] = tone;
    noise.data[pixel + 1] = tone;
    noise.data[pixel + 2] = tone;
    noise.data[pixel + 3] = Math.abs(value - 128) / 5;
  }
  context.putImageData(noise, 0, 0);
  return `url("${grain.toDataURL()}")`;
}

function getPigment(color: string): Pigment {
  if (!color) return neutral;
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 1;
  const context = swatch.getContext("2d", { willReadFrequently: true });
  if (!context) return neutral;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  const shade = (channel: number) => .18 + .82 * channel / 255;
  return [shade(red), shade(green), shade(blue)];
}

function makeSphere(context: CanvasRenderingContext2D) {
  const pixels = context.createImageData(size, size);
  const surfaces = new Float32Array(size * size * 4);
  const texture = new Float32Array(size * size);
  const fineGrain = makeTextureField(4, 2713);
  const stoneTone = makeTextureField(13, 8099);
  const mineralPatches = makeTextureField(38, 14407);
  const diffuse = new Float32Array(lightSteps + 1);
  const glossy = new Float32Array(lightSteps + 1);

  for (let sample = 0; sample <= lightSteps; sample++) {
    const incidence = sample / lightSteps;
    diffuse[sample] = Math.sqrt(incidence) * smooth(incidence * 10);
    glossy[sample] = incidence ** 28;
  }

  for (let index = 0; index < size * size; index++) {
    const column = index % size;
    const row = Math.floor(index / size);
    const x = (column + .5 - size / 2) / radius;
    const y = (row + .5 - size / 2) / radius;
    const distance = x * x + y * y;
    if (distance >= 1) continue;

    const z = Math.sqrt(1 - distance);
    const side = x * lightSlopeX + y * lightSlopeY;
    const rim = (1 - z) ** 3;
    const pixel = index * 4;
    surfaces[pixel] = side;
    surfaces[pixel + 1] = z;
    surfaces[pixel + 2] = rim;
    surfaces[pixel + 3] = rim ** 2 * (12 + Math.max(0, -side) * 27);
    const longitude = (Math.atan2(x, z) / Math.PI + .5) * (size - 1);
    const latitude = (Math.asin(y) / Math.PI + .5) * (size - 1);
    texture[index] = mineralPatches(longitude, latitude) * 36 + stoneTone(longitude, latitude) * 24
      + fineGrain(longitude, latitude) * 12 + (grainByte(index + 173) / 255 - .5) * 6;
    pixels.data[pixel + 3] = 255 * Math.min(1, (1 - Math.sqrt(distance)) * radius);
  }

  return function render(progress: number, [red, green, blue]: Pigment) {
    // Light depth sets the terminator's position on the projected disc.
    const lightZ = fullLightDepth + (crescentLightDepth - fullLightDepth) * progress;
    const lightSide = Math.sqrt(1 - lightZ ** 2);
    const halfLength = Math.hypot(lightSide * lightSlopeLength, lightZ + 1);
    const halfSide = lightSide / halfLength;
    const halfZ = (lightZ + 1) / halfLength;

    for (let pixel = 0; pixel < surfaces.length; pixel += 4) {
      if (!pixels.data[pixel + 3]) continue;

      const side = surfaces[pixel];
      const z = surfaces[pixel + 1];
      const incidence = side * lightSide + z * lightZ;
      const light = diffuse[lookupIndex(incidence)];
      const reflection = glossy[lookupIndex(side * halfSide + z * halfZ)] * light;
      const edge = surfaces[pixel + 2] * (.085 + light * .69);
      const darkRim = surfaces[pixel + 3] * (1 - light);
      const mineralGrain = texture[pixel / 4] * light * smooth(light * 3);
      const luminance = 7 + light * 127 + reflection * 18 + edge * 78 + darkRim + mineralGrain;
      pixels.data[pixel] = luminance * red;
      pixels.data[pixel + 1] = luminance * green;
      pixels.data[pixel + 2] = luminance * blue;
    }

    context.putImageData(pixels, 0, 0);
  };
}

export function MoonScene({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLElement>(null);
  const atmosphere = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const scene = stage.current;
    const layer = atmosphere.current;
    const disc = canvas.current;
    if (!scene || !layer || !disc) return;
    const context = disc.getContext("2d");

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const landing = scene.closest("main");
    let phaseFrame = requestAnimationFrame(startPhase);
    let finishPhase: (() => void) | undefined;
    let colorFrame = 0;
    let progress = 0;
    let render: ReturnType<typeof makeSphere> | undefined;
    let pigment = getPigment(landing?.style.getPropertyValue("--scene-color") ?? "");

    function recolor() {
      const target = getPigment(landing?.style.getPropertyValue("--scene-color") ?? "");
      cancelAnimationFrame(colorFrame);
      if (!render || motion.matches) {
        pigment = target;
        render?.(progress, pigment);
        return;
      }

      const [red, green, blue] = pigment;
      const start = performance.now();
      function blend(now: number) {
        const fraction = Math.min(1, (now - start) / colorDuration);
        const elapsed = 1 - (1 - fraction) ** 3;
        pigment = [
          red + (target[0] - red) * elapsed,
          green + (target[1] - green) * elapsed,
          blue + (target[2] - blue) * elapsed,
        ];
        render?.(progress, pigment);
        if (fraction < 1) colorFrame = requestAnimationFrame(blend);
      }
      colorFrame = requestAnimationFrame(blend);
    }

    const theme = new MutationObserver(recolor);
    if (landing) theme.observe(landing, { attributes: true, attributeFilter: ["style"] });

    function clearIntroStyles() {
      delete scene!.dataset.lunarRevealing;
      scene!.style.removeProperty("--intro-progress");
      scene!.style.removeProperty("--intro-opacity");
      scene!.style.removeProperty("--intro-scale");
      scene!.style.removeProperty("--intro-filter");
    }

    function startPhase() {
      if (context) render = makeSphere(context);
      layer!.style.setProperty("--grain", makeGrain());
      let previousFrame = 0;
      let elapsed = 0;

      function paint(fraction: number) {
        const movement = smooth(fraction);
        scene!.style.setProperty("--intro-progress", String(fraction));
        scene!.style.setProperty("--intro-opacity", String(movement));
        scene!.style.setProperty("--intro-scale", String(introScale + (1 - introScale) * movement));
        scene!.style.setProperty("--intro-filter", `blur(${introBlur * (1 - movement)}px)`);
        progress = movement;
        render?.(progress, pigment);
      }

      function animate(now: number) {
        // A delayed paint should not make either edge jump ahead to catch up.
        elapsed += Math.min(now - previousFrame, 34);
        previousFrame = now;
        const progress = Math.min(1, elapsed / introDuration);
        paint(progress);
        if (progress < 1) phaseFrame = requestAnimationFrame(animate);
        else clearIntroStyles();
      }

      finishPhase = () => {
        cancelAnimationFrame(phaseFrame);
        clearIntroStyles();
        progress = 1;
        render?.(progress, pigment);
      };

      if (motion.matches) {
        finishPhase();
      } else {
        scene!.dataset.lunarRevealing = "";
        paint(0);
        phaseFrame = requestAnimationFrame((now) => {
          previousFrame = now;
          phaseFrame = requestAnimationFrame(animate);
        });
      }
      scene!.dataset.lunarReady = "";
    }

    function handleMotion(event: MediaQueryListEvent) {
      if (event.matches) {
        finishPhase?.();
        recolor();
      }
    }

    motion.addEventListener("change", handleMotion);

    return () => {
      cancelAnimationFrame(phaseFrame);
      cancelAnimationFrame(colorFrame);
      theme.disconnect();
      clearIntroStyles();
      motion.removeEventListener("change", handleMotion);
    };
  }, []);

  return (
    <section className="portfolio" ref={stage} style={introStyle} aria-label="Портфолио VR Design">
      <div className="atmosphere" ref={atmosphere} aria-hidden="true">
        <AmbientLight />
        <canvas className="moon" ref={canvas} width={size} height={size} />
      </div>
      <h1 className="wordmark"><label htmlFor="landing-command">VRDESIGNNNN</label></h1>
      {children}
    </section>
  );
}
