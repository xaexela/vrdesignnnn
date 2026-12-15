"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import { createCommandPlayer, type CommandCue } from "./command-sounds";
import { useEditMode } from "./edit-mode";
import { scrollToPricing } from "./pricing-button";
import styles from "./typing-commands.module.css";

type Shortcut = "pricing" | "moon" | "discord" | "edit";
type Action = Shortcut | { color: string };
type Word = { text: string; phase: "typing" | "success" | "error" };
const emptyWord: Word = { text: "", phase: "typing" };
const actions = new Map<string, Shortcut>([
  ["price", "pricing"], ["moon", "moon"], ["vrt", "discord"], ["edit", "edit"],
]);
const pauseMs = 700;
const confirmationMs = 280;
const errorMs = 620;
const character = /^[#\p{L}\p{N}]$/u;
const editable = "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='combobox']";
const contextualColors = new Set(["currentcolor", "inherit", "initial", "revert", "unset"]);

function colorAction(value: string): Action | undefined {
  if (/^(?:#[0-9a-f]{3}|#?[0-9a-f]{6})$/.test(value)) {
    return { color: value.startsWith("#") ? value : `#${value}` };
  }
  if (/^[a-z]{3,25}$/.test(value) && !contextualColors.has(value) && CSS.supports("color", value)) {
    return { color: value };
  }
}

function canonicalColor(color: string) {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return color;
  context.fillStyle = color;
  return String(context.fillStyle);
}

export function TypingCommands() {
  const overlay = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const discordForm = useRef<HTMLFormElement>(null);
  const audio = useRef<ReturnType<typeof createCommandPlayer>>(null);
  const [word, setWord] = useState(emptyWord);
  const [composing, setComposing] = useState(false);
  const [moonlit, setMoonlit] = useState(false);
  const { toggleEditing } = useEditMode();

  const playSound = useCallback((cue: CommandCue) => {
    if (typeof AudioContext !== "function" || (!audio.current && cue !== "key")) return;
    try {
      const player = audio.current ??= createCommandPlayer();
      const { context } = player;
      if (context.state === "running") player.play(cue);
      else if (cue === "key") {
        void context.resume().then(() => {
          if (player === audio.current && context.state === "running") player.play(cue);
        }).catch(() => undefined);
      }
    } catch {
      // The command remains usable if the browser cannot play audio.
    }
  }, []);

  const run = useEffectEvent((confirmed: Word, action: Action) => {
    if (word !== confirmed || composing) return;
    setWord(emptyWord);
    input.current?.blur();

    if (typeof action === "object") {
      const landing = overlay.current?.closest("main");
      if (landing) {
        const color = action.color === "transparent" ? "" : canonicalColor(action.color);
        const active = landing.style.getPropertyValue("--scene-color");
        const next = color === active ? "" : color;
        landing.toggleAttribute("data-scene-colored", !!next);
        if (next) landing.style.setProperty("--scene-color", next);
        else landing.style.removeProperty("--scene-color");
      }
      return;
    }

    switch (action) {
      case "pricing":
        scrollToPricing();
        break;
      case "moon":
        setMoonlit((enabled) => !enabled);
        break;
      case "discord":
        discordForm.current?.requestSubmit();
        break;
      case "edit":
        toggleEditing();
        break;
    }
  });

  useEffect(() => {
    if (!word.text.trim() || composing) return;
    if (word.phase !== "typing") playSound(word.phase);

    const controller = new AbortController();
    const text = word.text.trim().toLowerCase();
    const action = actions.get(text) ?? colorAction(text);
    const delay = word.phase === "typing" ? pauseMs : word.phase === "success" ? confirmationMs : errorMs;
    const timeout = window.setTimeout(async () => {
      if (word.phase === "typing") {
        let accepted = !!action;
        if (action === "edit") {
          accepted = await fetch("/api/admin-auth/session", { cache: "no-store", signal: controller.signal })
            .then((response) => response.status === 204, () => false);
        }
        if (!controller.signal.aborted) {
          setWord((current) => current === word ? { text: word.text, phase: accepted ? "success" : "error" } : current);
        }
      } else if (word.phase === "success" && action) {
        run(word, action);
      } else {
        setWord((current) => current === word ? emptyWord : current);
      }
    }, delay);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [word, composing, playSound]);

  const capture = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
      (event.target instanceof Element && event.target.closest(editable))) return;

    if (event.key === "Escape" && word.text) {
      setWord(emptyWord);
    } else if (event.key === "Backspace" && word.text) {
      event.preventDefault();
      playSound("key");
      setWord({ text: Array.from(word.text).slice(0, -1).join(""), phase: "typing" });
    } else if (!event.repeat && character.test(event.key)) {
      event.preventDefault();
      const text = word.phase === "error" ? event.key : word.text + event.key;
      if (text.length <= 32) {
        playSound("key");
        setWord((current) => {
          const next = current.phase === "error" ? event.key : current.text + event.key;
          return next.length <= 32 ? { text: next, phase: "typing" } : current;
        });
      }
    }
  });

  useEffect(() => {
    const landing = overlay.current?.closest("main");
    function keydown(event: globalThis.KeyboardEvent) { capture(event); }
    function stopCapture(event: FocusEvent) {
      if (event.target instanceof Element && event.target !== input.current && event.target.closest(editable)) {
        setWord(emptyWord);
      }
    }
    function openTouchInput(event: MouseEvent) {
      if (!(event instanceof PointerEvent) || event.pointerType !== "touch" || !(event.target instanceof Element)) return;
      if (event.target.matches("main, .portfolio, #services")) {
        input.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("focusin", stopCapture);
    window.addEventListener("click", openTouchInput);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("focusin", stopCapture);
      window.removeEventListener("click", openTouchInput);
      landing?.style.removeProperty("--scene-color");
      landing?.removeAttribute("data-scene-colored");
      const context = audio.current?.context;
      audio.current = null;
      if (context) void context.close().catch(() => undefined);
    };
  }, []);

  function handleInputKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && !event.nativeEvent.isComposing) {
      setWord(emptyWord);
      event.currentTarget.blur();
    }
  }

  return (
    <div className={styles.overlay} ref={overlay} data-moonlit={moonlit ? "" : undefined}>
      <input id="landing-command" ref={input} className={styles.visuallyHidden} aria-label="Команда"
        autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={32} value={word.text}
        onKeyDown={handleInputKey}
        onBlur={() => { setWord(emptyWord); setComposing(false); }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={(event) => {
          setComposing(false);
          setWord({ text: event.currentTarget.value, phase: "typing" });
        }}
        onChange={(event) => {
          playSound("key");
          setWord({ text: event.target.value, phase: "typing" });
        }}
      />
      {word.text && (
        <div className={styles.word} data-command-phase={word.phase} aria-hidden="true">
          {Array.from(word.text, (key, index) => <kbd key={index}>{key.toUpperCase()}</kbd>)}
        </div>
      )}
      <span className={styles.visuallyHidden} role="status">{word.phase === "error" ? "Команда не найдена." : ""}</span>
      <form ref={discordForm} action="/api/admin-auth/discord" method="post" hidden />
    </div>
  );
}
