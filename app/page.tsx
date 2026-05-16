import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink, MessageSquare } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const EXAMPLE_QUESTIONS = [
  "Qual o próximo passo para evoluir minha build?",
  "Quais itens devo priorizar para meu Monk?",
  "Onde farmar Chaos Orbs com eficiência?",
  "Meu personagem aguenta mapas T15?",
  "Qual a melhor árvore de passivas para dano de fogo?",
  "Como melhorar minha defesa sem perder DPS?",
];

const STEPS = [
  {
    number: "01",
    title: "Conecte sua conta",
    body: "Autorize o acesso à sua conta Path of Exile 2 com um clique. Seus dados ficam seguros.",
  },
  {
    number: "02",
    title: "Abra o ChatGPT",
    body: "Acesse o assistente PoE2 AI direto no ChatGPT. Já configurado com seus personagens e itens.",
  },
  {
    number: "03",
    title: "Pergunte qualquer coisa",
    body: "Build, farm, itens, passivas — o AI responde com base no seu personagem real.",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="min-h-screen bg-poe-base text-poe-text overflow-x-hidden">

      {/* Nav */}
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-sm font-semibold uppercase tracking-poe-widest text-poe-gold">
          PoE2 AI
        </span>
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <a href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai" target="_blank" rel="noopener noreferrer">
              Abrir no ChatGPT
              <ExternalLink className="ml-1 h-3 w-3" aria-hidden="true" />
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={user ? "/dashboard" : "/login"}>
              {user ? "Dashboard" : "Sign in"}
            </Link>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-8 px-6 pb-12 pt-8 md:grid-cols-[1fr_480px] md:gap-0 md:pt-4">

        {/* Left */}
        <div className="relative z-10">
          <Badge variant="gold" className="mb-6">Path of Exile 2 + ChatGPT</Badge>
          <h1 className="text-5xl font-bold leading-[1.1] tracking-tight text-poe-text md:text-6xl lg:text-7xl">
            Seu guia de<br />
            <span className="text-poe-gold">build pessoal</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-poe-muted">
            Conecte sua conta PoE2 e pergunte ao AI sobre builds, itens e farm — respostas baseadas no seu personagem real.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild variant="primary">
              <a
                href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir no ChatGPT
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
            <Button asChild variant="ghost">
              <Link href={user ? "/dashboard" : "/login"}>
                {user ? "Meu dashboard" : "Conectar conta"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Right — character image */}
        <div className="relative flex items-end justify-center md:justify-end">
          <div
            className="pointer-events-none absolute inset-0 -top-20"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(ellipse 60% 80% at 50% 60%, rgba(200,168,98,0.18) 0%, rgba(200,168,98,0.06) 40%, transparent 70%)",
            }}
          />
          <div
            className="pointer-events-none absolute bottom-0 left-1/2 h-32 w-4/5 -translate-x-1/2"
            aria-hidden="true"
            style={{
              background: "radial-gradient(ellipse at center, rgba(200,168,98,0.12) 0%, transparent 70%)",
              filter: "blur(12px)",
            }}
          />
          <div className="relative h-[480px] w-[380px] md:h-[560px] md:w-[440px]">
            <Image
              src="/images/hero-character.webp"
              alt="Path of Exile 2 character"
              fill
              priority
              className="object-contain object-bottom drop-shadow-[0_0_40px_rgba(200,168,98,0.25)]"
            />
          </div>
        </div>
      </section>

      {/* Divider */}
      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      {/* Example questions */}
      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <p className="mb-3 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
          O que você pode perguntar
        </p>
        <h2 className="mb-10 text-2xl font-bold text-poe-text">
          Perguntas reais, respostas do seu personagem
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXAMPLE_QUESTIONS.map((q) => (
            <a
              key={q}
              href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 rounded-md border border-poe-border bg-poe-raised p-4 shadow-poe-md transition-colors duration-200 hover:border-poe-gold/40 hover:bg-poe-overlay"
            >
              <MessageSquare
                className="mt-0.5 h-4 w-4 shrink-0 text-poe-gold opacity-60 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
              <span className="text-sm leading-6 text-poe-muted group-hover:text-poe-text transition-colors">
                &ldquo;{q}&rdquo;
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Divider */}
      <div className="mx-auto max-w-6xl px-6">
        <div className="h-px bg-gradient-to-r from-transparent via-poe-border to-transparent" />
      </div>

      {/* How it works */}
      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <p className="mb-3 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
          Como funciona
        </p>
        <h2 className="mb-10 text-2xl font-bold text-poe-text">
          Em 3 passos
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.number} className="flex gap-5">
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-poe-gold opacity-40">{step.number}</span>
                {i < STEPS.length - 1 && (
                  <div className="mt-2 w-px flex-1 bg-poe-border" />
                )}
              </div>
              <div className="pb-6">
                <h3 className="mb-2 text-base font-semibold text-poe-text">{step.title}</h3>
                <p className="text-sm leading-6 text-poe-muted">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA strip */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-16">
        <div className="relative overflow-hidden rounded-md border border-poe-border bg-poe-raised p-8 text-center shadow-poe-md">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background: "radial-gradient(ellipse at 50% 0%, rgba(200,168,98,0.08) 0%, transparent 60%)",
            }}
          />
          <p className="relative mb-2 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
            Pronto para jogar melhor?
          </p>
          <h2 className="relative mb-2 text-2xl font-bold text-poe-text">
            Conecte e pergunte agora
          </h2>
          <p className="relative mb-6 text-sm text-poe-muted">
            Conecte sua conta uma vez. O AI cuida do resto.
          </p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Button asChild variant="primary">
              <a
                href="https://chatgpt.com/g/g-6a089cde4f58819194cb855c60449cd6-path-of-exile-2-ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir no ChatGPT
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
            <Button asChild variant="ghost">
              <Link href={user ? "/dashboard" : "/login"}>
                {user ? "Meu dashboard" : "Conectar conta"}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto w-full max-w-6xl px-6 pb-8">
        <p className="text-xs leading-5 text-poe-rust">
          Não afiliado à Grinding Gear Games. Path of Exile 2 é marca registrada da GGG.
        </p>
      </footer>
    </main>
  );
}
