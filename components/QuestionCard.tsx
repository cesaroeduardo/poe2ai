"use client";

import { useRef } from "react";
import { MessageSquare, ExternalLink } from "lucide-react";

const CHATGPT_URL =
  "https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai";

export function QuestionCard({ question }: { question: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function handleMouseEnter() {
    if (!audioRef.current) {
      audioRef.current = new Audio("/sound/alertsound6.mp3");
    }
    audioRef.current.currentTime = 0;
    audioRef.current.volume = 0.2;
    audioRef.current.playbackRate = 1.5;
    audioRef.current.play().catch(() => {});
  }

  return (
    <a
      href={`${CHATGPT_URL}?prompt=${encodeURIComponent(question)}`}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={handleMouseEnter}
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
