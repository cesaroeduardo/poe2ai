"use client";

import { useEffect } from "react";
import { MessageSquare, ExternalLink } from "lucide-react";

const CHATGPT_URL =
  "https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai";

let audio: HTMLAudioElement | null = null;
let unlocked = false;

function init() {
  if (typeof window === "undefined" || audio) return;
  audio = new Audio("/sound/alertsound6.mp3");
  audio.volume = 0.2;
  audio.playbackRate = 1.5;
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  init();
  audio
    ?.play()
    .then(() => {
      audio!.pause();
      audio!.currentTime = 0;
    })
    .catch(() => {});
  document.removeEventListener("pointerdown", unlock);
}

function playSound() {
  if (!unlocked || !audio) return;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

export function QuestionCard({ question }: { question: string }) {
  useEffect(() => {
    init();
    document.addEventListener("pointerdown", unlock);
    return () => document.removeEventListener("pointerdown", unlock);
  }, []);

  return (
    <a
      href={`${CHATGPT_URL}?prompt=${encodeURIComponent(question)}`}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={playSound}
      className="group relative flex items-start gap-3 rounded-md border border-poe-border bg-poe-raised p-4 shadow-poe-md transition-colors duration-200 hover:border-poe-gold/40 hover:bg-poe-overlay"
    >
      <ExternalLink
        className="absolute right-2 top-2 h-3 w-3 text-poe-gold opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        aria-hidden="true"
      />
      <MessageSquare
        className="mt-0.5 h-4 w-4 shrink-0 text-poe-gold opacity-60 transition-opacity group-hover:opacity-100"
        aria-hidden="true"
      />
      <span className="text-sm leading-6 text-poe-muted transition-colors group-hover:text-poe-text">
        &ldquo;{question}&rdquo;
      </span>
    </a>
  );
}
