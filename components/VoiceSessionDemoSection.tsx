"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Shell, Panel } from "@/components/ui/surface";
import {
  VoiceSession,
  type VoiceActivity,
  type VoiceSessionLabels,
  type VoiceTurn,
} from "@/components/ui/voice-session";
import type { Locale } from "@/lib/i18n";

interface VoiceSessionDemoSectionProps {
  locale: Locale;
  userLabel: string;
  aiLabel: string;
  userMessage: string;
  aiMessage: string;
  userMessage2: string;
  aiMessage2: string;
}

function getLabels(locale: Locale, userLabel: string): Partial<VoiceSessionLabels> {
  if (locale === "pt") {
    return {
      you: userLabel,
      thinking: "Pensando",
      listening: "Ouvindo",
      connecting: "Conectando",
      muted: "Silenciado",
      onHold: "Em espera",
      speaking: (name) => `${name} falando`,
      voice: (v) => `voz ${v}`,
      mute: "Mutar",
      unmute: "Ativar",
      hold: "Pausar",
      resume: "Retomar",
      end: "Reiniciar",
    };
  }
  if (locale === "es") {
    return {
      you: userLabel,
      thinking: "Pensando",
      listening: "Escuchando",
      muted: "Silenciado",
      onHold: "En espera",
      speaking: (name) => `${name} hablando`,
      mute: "Silenciar",
      unmute: "Activar",
      hold: "Pausar",
      resume: "Reanudar",
      end: "Reiniciar",
    };
  }
  if (locale === "fr") {
    return {
      you: userLabel,
      thinking: "Réflexion",
      listening: "À l'écoute",
      muted: "Muet",
      onHold: "En pause",
      speaking: (name) => `${name} parle`,
      mute: "Couper",
      unmute: "Activer",
      hold: "Pause",
      resume: "Reprendre",
      end: "Relancer",
    };
  }
  return {
    you: userLabel,
    end: "Restart",
  };
}

export function VoiceSessionDemoSection({
  locale,
  userLabel,
  aiLabel,
  userMessage,
  aiMessage,
  userMessage2,
  aiMessage2,
}: VoiceSessionDemoSectionProps) {
  const [activity, setActivity] = useState<VoiceActivity>("listening");
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [held, setHeld] = useState(false);
  const [muted, setMuted] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const heldRef = useRef(held);
  heldRef.current = held;

  const script = useMemo(
    () => [
      { id: "u1", speaker: "user" as const, text: userMessage },
      { id: "a1", speaker: "agent" as const, text: aiMessage },
      { id: "u2", speaker: "user" as const, text: userMessage2 },
      { id: "a2", speaker: "agent" as const, text: aiMessage2 },
    ],
    [userMessage, aiMessage, userMessage2, aiMessage2],
  );

  const getLevel = useCallback(() => {
    const t = performance.now() * 0.004;
    return 0.42 + 0.36 * Math.abs(Math.sin(t) * Math.cos(t * 0.63));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const step = () => {
          if (cancelled) return;
          if (heldRef.current) {
            const t = setTimeout(step, 200);
            timers.push(t);
            return;
          }
          resolve();
        };
        const t = setTimeout(step, ms);
        timers.push(t);
      });

    async function runLoop() {
      while (!cancelled) {
        setTurns([]);
        setActivity("listening");
        await wait(650);

        for (let idx = 0; idx < script.length && !cancelled; idx++) {
          const item = script[idx];
          const wordList = item.text.split(/\s+/).filter(Boolean);

          if (item.speaker === "agent") {
            setActivity("thinking");
            await wait(1100);
            if (cancelled) break;
          }

          setActivity(item.speaker === "user" ? "user" : "agent");
          setTurns((prev) => [...prev, { ...item, spoken: 0 }]);

          const wordDelay = item.speaker === "user" ? 165 : 115;
          for (let w = 1; w <= wordList.length && !cancelled; w++) {
            await wait(wordDelay);
            if (cancelled) break;
            setTurns((prev) =>
              prev.map((t) => (t.id === item.id ? { ...t, spoken: w } : t)),
            );
          }

          if (cancelled) break;
          setTurns((prev) =>
            prev.map((t) => (t.id === item.id ? { ...t, spoken: undefined } : t)),
          );
          setActivity("listening");
          await wait(item.speaker === "user" ? 700 : 2400);
        }

        await wait(2200);
      }
    }

    void runLoop();

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [script, runKey]);

  function handleRestart() {
    setHeld(false);
    setMuted(false);
    setStartedAt(Date.now());
    setRunKey((k) => k + 1);
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 md:py-16">
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="relative min-w-0">
          <VoiceSession
            activity={activity}
            getLevel={getLevel}
            turns={turns}
            agentName={aiLabel}
            title="Voice Session"
            subtitle=""
            startedAt={startedAt}
            muted={muted}
            onMutedChange={setMuted}
            held={held}
            onHeldChange={setHeld}
            onEnd={handleRestart}
            labels={getLabels(locale, userLabel)}
            className="h-full max-w-none lg:absolute lg:inset-0"
          />
        </div>

        <Shell className="h-fit">
          <Panel className="relative aspect-video w-full overflow-hidden">
            <Image
              src="/images/gameplay.gif"
              alt="Path of Exile 2 gameplay"
              fill
              unoptimized
              className="object-cover"
              priority={false}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(5,3,3,0.18) 0%, transparent 30%, transparent 70%, rgba(5,3,3,0.5) 100%)",
              }}
            />
            <div className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 backdrop-blur-sm">
              <span
                className="block h-1.5 w-1.5 animate-pulse rounded-full bg-poe-crimson-bright"
                aria-hidden="true"
              />
              <span className="text-[10px] font-semibold tracking-poe-wider text-poe-text uppercase">
                Live
              </span>
            </div>
          </Panel>
        </Shell>
      </div>
    </section>
  );
}
