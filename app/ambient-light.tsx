"use client";

import { useEffect, useRef } from "react";

export function AmbientLight() {
  const light = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = light.current;
    if (!element) return;

    const layer = element;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    let previousTime = 0;
    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;

    function render(now: number) {
      frame = 0;
      const elapsed = previousTime ? Math.min(42, now - previousTime) : 16;
      const blend = 1 - Math.exp(-elapsed / 230);
      x += (targetX - x) * blend;
      y += (targetY - y) * blend;
      const settled = Math.hypot(targetX - x, targetY - y) < .15;

      if (settled) {
        x = targetX;
        y = targetY;
      }

      if (!x && !y) layer.style.removeProperty("transform");
      else layer.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;

      previousTime = settled ? 0 : now;
      if (!settled) queue();
    }

    function queue() {
      if (!frame && !document.hidden && !reduced.matches && pointer.matches) {
        frame = requestAnimationFrame(render);
      }
    }

    function follow(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !pointer.matches || reduced.matches) return;
      targetX = (event.clientX / window.innerWidth - .5) * 112;
      targetY = (event.clientY / window.innerHeight - .5) * 80;
      queue();
    }

    function release() {
      targetX = targetY = 0;
      queue();
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    }

    function handlePreference() {
      if (!pointer.matches || reduced.matches) {
        stop();
        x = y = targetX = targetY = 0;
        layer.style.removeProperty("transform");
      }
    }

    function handleVisibility() {
      layer.toggleAttribute("data-suspended", document.hidden);
      if (document.hidden) {
        targetX = targetY = 0;
        stop();
      } else {
        queue();
      }
    }

    handleVisibility();
    window.addEventListener("pointermove", follow, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", handleVisibility);
    pointer.addEventListener("change", handlePreference);
    reduced.addEventListener("change", handlePreference);

    return () => {
      stop();
      window.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", release);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", handleVisibility);
      pointer.removeEventListener("change", handlePreference);
      reduced.removeEventListener("change", handlePreference);
    };
  }, []);

  return <div className="ambient-light" ref={light} />;
}
