import React from "react";
import { resolveItemIconUrl } from "../shared/item-icons";

const CURRENCY_ALIASES: Record<string, { fullName: string; shortLabel: string }> = {
  ex: { fullName: "Exalted Orb", shortLabel: "ex" },
  exalted: { fullName: "Exalted Orb", shortLabel: "ex" },
  "exalted orb": { fullName: "Exalted Orb", shortLabel: "ex" },
  div: { fullName: "Divine Orb", shortLabel: "div" },
  divine: { fullName: "Divine Orb", shortLabel: "div" },
  "divine orb": { fullName: "Divine Orb", shortLabel: "div" },
  chaos: { fullName: "Chaos Orb", shortLabel: "chaos" },
  "chaos orb": { fullName: "Chaos Orb", shortLabel: "chaos" },
  regal: { fullName: "Regal Orb", shortLabel: "regal" },
  "regal orb": { fullName: "Regal Orb", shortLabel: "regal" },
  alch: { fullName: "Orb of Alchemy", shortLabel: "alch" },
  alchemy: { fullName: "Orb of Alchemy", shortLabel: "alch" },
  "orb of alchemy": { fullName: "Orb of Alchemy", shortLabel: "alch" },
  vaal: { fullName: "Vaal Orb", shortLabel: "vaal" },
  "vaal orb": { fullName: "Vaal Orb", shortLabel: "vaal" },
  annul: { fullName: "Orb of Annulment", shortLabel: "annul" },
  annulment: { fullName: "Orb of Annulment", shortLabel: "annul" },
  "orb of annulment": { fullName: "Orb of Annulment", shortLabel: "annul" },
  transmute: { fullName: "Orb of Transmutation", shortLabel: "transmute" },
  transmutation: { fullName: "Orb of Transmutation", shortLabel: "transmute" },
  "orb of transmutation": { fullName: "Orb of Transmutation", shortLabel: "transmute" },
  aug: { fullName: "Orb of Augmentation", shortLabel: "aug" },
  augmentation: { fullName: "Orb of Augmentation", shortLabel: "aug" },
  "orb of augmentation": { fullName: "Orb of Augmentation", shortLabel: "aug" },
  chance: { fullName: "Orb of Chance", shortLabel: "chance" },
  "orb of chance": { fullName: "Orb of Chance", shortLabel: "chance" },
  mirror: { fullName: "Mirror of Kalandra", shortLabel: "mirror" },
  "mirror of kalandra": { fullName: "Mirror of Kalandra", shortLabel: "mirror" },
  artificer: { fullName: "Artificer's Orb", shortLabel: "artificer" },
  gcp: { fullName: "Gemcutter's Prism", shortLabel: "gcp" }
};

export function resolveCurrencyVisual(currency: string): { iconUrl: string | null; shortLabel: string; fullName: string } {
  const key = currency.trim().toLowerCase();
  const alias = CURRENCY_ALIASES[key];
  const fullName = alias?.fullName ?? currency;
  const shortLabel = alias?.shortLabel ?? currency;
  const iconUrl = resolveItemIconUrl({ base: fullName, name: fullName });
  return { iconUrl, shortLabel, fullName };
}

export function CurrencyIcon({ currency, size = 16 }: { currency: string; size?: number }) {
  const { iconUrl, fullName } = resolveCurrencyVisual(currency);
  if (!iconUrl) return null;
  return (
    <img
      src={iconUrl}
      alt={fullName}
      title={fullName}
      width={size}
      height={size}
      className="currency-icon"
      style={{ width: size, height: size }}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}

export function CurrencyAmount({
  amount,
  currency,
  size = 15,
  prefix
}: {
  amount: number | string;
  currency: string;
  size?: number;
  prefix?: string;
}) {
  const { shortLabel } = resolveCurrencyVisual(currency);
  return (
    <span className="currency-inline">
      {prefix ? <span>{prefix}</span> : null}
      <CurrencyIcon currency={currency} size={size} />
      <span>
        {amount} {shortLabel}
      </span>
    </span>
  );
}
