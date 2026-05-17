"use client";

import { useRef, type ComponentPropsWithoutRef } from "react";

export function ChatGPTLink({ children, ...props }: ComponentPropsWithoutRef<"a">) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function handleMouseEnter(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!audioRef.current) {
      audioRef.current = new Audio("/sound/alertsound6.mp3");
      audioRef.current.volume = 0.2;
      audioRef.current.playbackRate = 1.5;
    }
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => {});
    props.onMouseEnter?.(e);
  }

  return (
    <a {...props} onMouseEnter={handleMouseEnter}>
      {children}
    </a>
  );
}
