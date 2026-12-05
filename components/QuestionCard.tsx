import { MessageSquare } from "lucide-react";
import { IconTile, Inset } from "@/components/ui/surface";

export function QuestionCard({ question }: { question: string }) {
  return (
    <Inset className="group flex items-start gap-3 p-3.5 transition-colors duration-200 hover:bg-white/[0.07]">
      <IconTile
        icon={MessageSquare}
        className="h-8 w-8 rounded-lg text-zinc-400 transition-colors group-hover:text-white"
      />
      <span className="pt-0.5 text-sm leading-6 text-poe-muted transition-colors group-hover:text-poe-text">
        &ldquo;{question}&rdquo;
      </span>
    </Inset>
  );
}
