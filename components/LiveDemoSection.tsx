"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Mic } from "lucide-react";

const USER_SPEED = 38;
const AI_SPEED = 20;
const AFTER_USER_PAUSE = 2800;
const AFTER_AI_PAUSE = 5000;
const START_DELAY = 500;

const WAVEFORM_BARS = [
  { maxH: 20, delay: -0.72 },
  { maxH: 34, delay: -0.58 },
  { maxH: 46, delay: -0.44 },
  { maxH: 38, delay: -0.30 },
  { maxH: 48, delay: -0.16 },
  { maxH: 36, delay: -0.30 },
  { maxH: 44, delay: -0.44 },
  { maxH: 30, delay: -0.58 },
  { maxH: 18, delay: -0.72 },
];

const PHASES: { convoIdx: number; speaker: "user" | "ai" }[] = [
  { convoIdx: 0, speaker: "user" },
  { convoIdx: 0, speaker: "ai" },
  { convoIdx: 1, speaker: "user" },
  { convoIdx: 1, speaker: "ai" },
];

interface LiveDemoSectionProps {
  eyebrow?: string;
  title?: string;
  userLabel: string;
  aiLabel: string;
  userMessage: string;
  aiMessage: string;
  userMessage2: string;
  aiMessage2: string;
}

function WaveformLoader({ active }: { active: boolean }) {
  return (
    <div
      className="amicro-waveform flex h-12 items-center justify-center gap-1.5"
      data-active={active ? "true" : "false"}
      aria-hidden="true"
    >
      {WAVEFORM_BARS.map((bar, idx) => (
        <span
          key={idx}
          className="amicro-waveform-bar block w-[3.5px] rounded-full bg-white"
          style={{
            height: bar.maxH,
            animationDelay: `${bar.delay}s`,
            transform: active ? undefined : "scaleY(0.18)",
            opacity: active ? undefined : 0.22,
          }}
        />
      ))}
    </div>
  );
}

export function LiveDemoSection({
  eyebrow,
  title,
  userLabel,
  aiLabel,
  userMessage,
  aiMessage,
  userMessage2,
  aiMessage2,
}: LiveDemoSectionProps) {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };

    clear();
    setText("");
    setTyping(false);

    const conversations = [
      { user: userMessage, ai: aiMessage },
      { user: userMessage2, ai: aiMessage2 },
    ];

    const { convoIdx, speaker } = PHASES[phaseIdx];
    const msg = conversations[convoIdx][speaker];
    const speed = speaker === "user" ? USER_SPEED : AI_SPEED;
    const pause = speaker === "user" ? AFTER_USER_PAUSE : AFTER_AI_PAUSE;

    const startTimer = setTimeout(() => {
      setTyping(true);
      let i = 0;

      const tick = () => {
        i++;
        setText(msg.slice(0, i));
        if (i < msg.length) {
          const t = setTimeout(tick, speed);
          timers.current.push(t);
        } else {
          setTyping(false);
          const t = setTimeout(() => {
            setPhaseIdx((p) => (p + 1) % PHASES.length);
          }, pause);
          timers.current.push(t);
        }
      };

      tick();
    }, START_DELAY);

    timers.current.push(startTimer);
    return clear;
  }, [phaseIdx, userMessage, aiMessage, userMessage2, aiMessage2]);

  const { convoIdx, speaker } = PHASES[phaseIdx];
  const isUser = speaker === "user";
  const label = isUser ? userLabel : aiLabel;
  const accentColor = isUser ? "text-poe-gold" : "text-poe-gold-bright";

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16">
      {eyebrow && (
        <p className="mb-3 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
          {eyebrow}
        </p>
      )}
      {title && <h2 className="mb-10 text-2xl font-bold text-poe-text">{title}</h2>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Voice frame */}
        <div className="flex flex-col rounded-md border border-poe-border bg-poe-raised p-6 shadow-poe-md min-h-[280px]">
          {/* Speaker header */}
          <div className="flex items-center gap-2">
            {isUser ? (
              <Mic className="h-4 w-4 text-poe-gold" aria-hidden="true" />
            ) : (
              <Image
                src="/images/favicon.png"
                alt="LuminarchAI"
                width={16}
                height={16}
                className="h-4 w-4 object-contain"
              />
            )}
            <span className={`text-sm font-semibold ${accentColor}`}>{label}</span>
          </div>

          {/* Waveform loader */}
          <div className="py-6">
            <WaveformLoader active={typing} />
          </div>

          {/* Subtitle */}
          <div className="grid flex-1">
            {[userMessage, aiMessage, userMessage2, aiMessage2].map((msg, idx) => (
              <p
                key={idx}
                aria-hidden="true"
                className="invisible col-start-1 row-start-1 select-none text-center text-sm leading-6"
              >
                {msg}
              </p>
            ))}
            <p className={`col-start-1 row-start-1 text-center text-sm leading-6 ${isUser ? "text-poe-text" : "text-poe-muted"}`}>
              {text}
              {typing && (
                <span
                  className="inline-block w-[2px] h-[13px] ml-[1px] align-middle rounded-full bg-current animate-pulse"
                  aria-hidden="true"
                />
              )}
            </p>
          </div>

          {/* Progress dots */}
          <div className="mt-5 flex justify-center gap-2" aria-hidden="true">
            {[0, 1].map((i) => (
              <span
                key={i}
                className="block h-[3px] rounded-full transition-all duration-500"
                style={{
                  width: convoIdx === i ? 20 : 6,
                  backgroundColor: convoIdx === i ? "#ffffff" : "#2a2a32",
                }}
              />
            ))}
          </div>
        </div>

        {/* Gameplay GIF */}
        <div className="relative overflow-hidden rounded-md border border-poe-border shadow-poe-md min-h-[280px] bg-poe-base">
          <Image
            src="/images/gameplay.gif"
            alt="Path of Exile 2 gameplay"
            fill
            unoptimized
            className="object-cover"
            priority={false}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(to bottom, rgba(5,3,3,0.18) 0%, transparent 30%, transparent 70%, rgba(5,3,3,0.5) 100%)",
            }}
          />
          <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-sm bg-poe-base/75 px-2 py-0.5 backdrop-blur-sm">
            <span
              className="block h-1.5 w-1.5 rounded-full bg-poe-crimson-bright animate-pulse"
              aria-hidden="true"
            />
            <span className="text-[10px] font-semibold uppercase tracking-poe-wider text-poe-text">
              Live
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
