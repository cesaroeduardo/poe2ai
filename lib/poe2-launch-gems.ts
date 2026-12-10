import launchGems from "@/lib/poe2-launch-gems.json";

export type LaunchGemRequirements = { level?: number; str?: number; dex?: number; int?: number };

export type LaunchGem = {
  id: string;
  name: string;
  type?: string;
  tier?: number;
  tags?: string;
  weapon?: string;
  persistent?: boolean;
  requirements?: Record<string, LaunchGemRequirements>;
  note?: string;
  className?: "Duelist" | "Shadow";
  ascendancy?: "Knight" | "Infiltrator";
  grant?: "ascendancy" | "weapon";
  iconUrl?: string;
  previewOnly?: boolean;
  source: string;
};

type LaunchFile = {
  gems: LaunchGem[];
  alreadyInCatalog: { en: string; pt: string }[];
};

const data = launchGems as LaunchFile;

/** Verified preview data for the 1.0 Shadow and Duelist family, not a complete export. */
export const POE2_LAUNCH_GEMS: LaunchGem[] = data.gems;

export function launchSkillEntries(): { en: string; pt: string }[] {
  const names = [...data.gems.map((gem) => gem.name), ...data.alreadyInCatalog.map((skill) => skill.en)];
  return [...new Set(names)]
    .sort((a, b) => a.localeCompare(b, "en"))
    .map((en) => ({ en, pt: en }));
}
