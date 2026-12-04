"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Shield, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { COMPANION_SLOTS, type CompanionSlot, type GggItem } from "@/lib/catalog/types";
import type { Dictionary } from "@/lib/i18n";

type ManualCharacter = {
  id: string;
  name: string;
  class: string | null;
  ascendancy: string | null;
  level: number | null;
  mainSkill: string | null;
  league: string | null;
  isActive: boolean;
};

export function ManualCharacterPanel({ dictionary }: { dictionary: Dictionary }) {
  const [characters, setCharacters] = useState<ManualCharacter[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<GggItem[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [charClass, setCharClass] = useState("");
  const [ascendancy, setAscendancy] = useState("");
  const [level, setLevel] = useState("");
  const [mainSkill, setMainSkill] = useState("");
  const [league, setLeague] = useState("Standard");

  const [slot, setSlot] = useState<CompanionSlot>("Weapon");
  const [rawText, setRawText] = useState("");
  const [feedback, setFeedback] = useState<{ text: string; type: "error" | "info" } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadCharacters = useCallback(async () => {
    const res = await fetch("/api/companion/characters");
    if (!res.ok) return;
    const payload = (await res.json()) as { characters?: ManualCharacter[] };
    const list = Array.isArray(payload.characters) ? payload.characters : [];
    setCharacters(list);
    setSelectedId((prev) => {
      if (prev && list.some((c) => c.id === prev)) return prev;
      return list.find((c) => c.isActive)?.id ?? list[0]?.id ?? null;
    });
  }, []);

  const loadGear = useCallback(async (charId: string) => {
    const res = await fetch(`/api/companion/characters/${encodeURIComponent(charId)}/gear`);
    if (!res.ok) {
      setEquipment([]);
      return;
    }
    const payload = (await res.json()) as { character?: { equipment?: GggItem[] } };
    setEquipment(Array.isArray(payload.character?.equipment) ? payload.character.equipment : []);
  }, []);

  useEffect(() => {
    void loadCharacters();
  }, [loadCharacters]);

  useEffect(() => {
    if (selectedId) {
      void loadGear(selectedId);
    } else {
      setEquipment([]);
    }
  }, [selectedId, loadGear]);

  async function handleSaveCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/companion/characters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          class: charClass.trim() || null,
          ascendancy: ascendancy.trim() || null,
          level: level ? Number(level) : null,
          mainSkill: mainSkill.trim() || null,
          league: league.trim() || "Standard",
          isActive: true
        })
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({ text: payload.error ?? "Unable to save character.", type: "error" });
        return;
      }
      setName("");
      setCharClass("");
      setAscendancy("");
      setLevel("");
      setMainSkill("");
      setShowForm(false);
      await loadCharacters();
      if (payload.character?.id) setSelectedId(payload.character.id);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveGear(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !rawText.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/companion/characters/${encodeURIComponent(selectedId)}/gear`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, rawText })
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({ text: payload.error ?? "Unable to parse item.", type: "error" });
        return;
      }
      setRawText("");
      setFeedback({ text: dictionary.dashboard.manualItemSaved, type: "info" });
      await loadGear(selectedId);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveGear(targetSlot: CompanionSlot) {
    if (!selectedId) return;
    setFeedback(null);
    const res = await fetch(
      `/api/companion/characters/${encodeURIComponent(selectedId)}/gear?slot=${encodeURIComponent(targetSlot)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      await loadGear(selectedId);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-poe-gold" aria-hidden="true" />
            <h2 className="text-xl font-bold text-poe-text">{dictionary.dashboard.manualTitle}</h2>
            <Badge variant="default">{dictionary.dashboard.manualActiveBadge}</Badge>
          </div>
          <p className="mt-1 text-sm text-poe-muted">{dictionary.dashboard.manualSubtitle}</p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {dictionary.dashboard.manualAddCharacter}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSaveCharacter} className="mt-4 grid gap-3 rounded border border-poe-border bg-poe-overlay p-4 md:grid-cols-3">
          <input
            className="rounded border border-poe-border bg-poe-base px-3 py-2 text-sm text-poe-text"
            placeholder={dictionary.dashboard.manualCharName}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            className="rounded border border-poe-border bg-poe-base px-3 py-2 text-sm text-poe-text"
            placeholder={dictionary.dashboard.manualCharClass}
            value={charClass}
            onChange={(e) => setCharClass(e.target.value)}
          />
          <input
            className="rounded border border-poe-border bg-poe-base px-3 py-2 text-sm text-poe-text"
            placeholder={dictionary.dashboard.manualCharAscendancy}
            value={ascendancy}
            onChange={(e) => setAscendancy(e.target.value)}
          />
          <input
            type="number"
            min={1}
            max={100}
            className="rounded border border-poe-border bg-poe-base px-3 py-2 text-sm text-poe-text"
            placeholder={dictionary.dashboard.manualCharLevel}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />
          <input
            className="rounded border border-poe-border bg-poe-base px-3 py-2 text-sm text-poe-text"
            placeholder={dictionary.dashboard.manualCharSkill}
            value={mainSkill}
            onChange={(e) => setMainSkill(e.target.value)}
          />
          <div className="flex gap-2">
            <input
              className="w-full rounded border border-poe-border bg-poe-base px-3 py-2 text-sm text-poe-text"
              placeholder={dictionary.dashboard.manualCharLeague}
              value={league}
              onChange={(e) => setLeague(e.target.value)}
            />
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {dictionary.dashboard.manualSaveCharacter}
            </Button>
          </div>
        </form>
      )}

      {feedback && (
        <p
          role="alert"
          className={[
            "mt-4 rounded border px-4 py-2.5 text-sm",
            feedback.type === "error"
              ? "border-poe-crimson-surface bg-poe-crimson-surface text-poe-crimson-bright"
              : "border-poe-gold-surface bg-poe-gold-surface text-poe-gold"
          ].join(" ")}
        >
          {feedback.text}
        </p>
      )}

      {characters.length > 0 ? (
        <div className="mt-5 grid gap-4">
          <div className="flex flex-wrap gap-2">
            {characters.map((char) => {
              const selected = char.id === selectedId;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => setSelectedId(char.id)}
                  className={[
                    "rounded border px-3 py-1.5 text-sm transition-colors",
                    selected
                      ? "border-poe-gold bg-poe-gold-surface text-poe-gold"
                      : "border-poe-border bg-poe-overlay text-poe-text hover:border-poe-gold/40"
                  ].join(" ")}
                >
                  {char.name}
                  {char.class ? ` · ${char.class}` : ""}
                  {char.level ? ` (${dictionary.dashboard.level} ${char.level})` : ""}
                </button>
              );
            })}
          </div>

          {selectedId && (
            <div className="grid gap-4 md:grid-cols-2">
              <form onSubmit={handleSaveGear} className="grid gap-2.5 rounded border border-poe-border bg-poe-overlay p-4">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-poe-wider text-poe-rust">
                    {dictionary.dashboard.manualSelectSlot}
                  </label>
                  <select
                    className="rounded border border-poe-border bg-poe-base px-2.5 py-1 text-sm text-poe-text"
                    value={slot}
                    onChange={(e) => setSlot(e.target.value as CompanionSlot)}
                  >
                    {COMPANION_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={5}
                  className="w-full rounded border border-poe-border bg-poe-base p-2.5 font-mono text-xs text-poe-text"
                  placeholder={dictionary.dashboard.manualPasteItem}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                />

                <Button type="submit" variant="primary" size="sm" disabled={saving || !rawText.trim()}>
                  {dictionary.dashboard.manualSaveItem}
                </Button>
              </form>

              <div className="rounded border border-poe-border bg-poe-overlay p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-poe-wider text-poe-rust">
                  {dictionary.dashboard.manualEquippedSlots}
                </h3>
                {equipment.length > 0 ? (
                  <div className="grid gap-2">
                    {equipment.map((item) => (
                      <div
                        key={item.id ?? item.inventoryId}
                        className="flex items-center justify-between gap-2 rounded border border-poe-border/70 bg-poe-base px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono text-poe-gold">{item.inventoryId}: </span>
                          <span className="font-semibold text-poe-text">
                            {[item.name, item.typeLine].filter(Boolean).join(" — ")}
                          </span>
                        </div>
                        {item.inventoryId && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveGear(item.inventoryId!)}
                            className="text-poe-muted hover:text-poe-crimson-bright"
                            title={dictionary.dashboard.manualRemoveItem}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-poe-muted">
                    {dictionary.dashboard.manualNoCharacters}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-4 text-sm text-poe-muted">{dictionary.dashboard.manualNoCharacters}</p>
      )}
    </Card>
  );
}
