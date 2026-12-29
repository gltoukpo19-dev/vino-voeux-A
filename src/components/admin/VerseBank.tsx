"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Field, Icon, Modal, SectionTitle, Spinner, StatusBadge, useToast } from "@/components/ui";
import { api } from "@/lib/client-api";
import type { ClientVerse } from "@/lib/client-types";
import { DEFAULT_LICENSE, DEFAULT_TRANSLATION, THEMES } from "@/lib/verse-bank";
import { cn } from "@/lib/utils";

export function VerseBank() {
  const [verses, setVerses] = useState<ClientVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<ClientVerse | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const { notify, element } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ verses: ClientVerse[] }>("/api/verses");
      setVerses(data.verses);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    verses.forEach((verse) => {
      map[verse.theme] = (map[verse.theme] ?? 0) + 1;
    });
    return map;
  }, [verses]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return verses.filter((verse) => {
      if (theme !== "all" && verse.theme !== theme) return false;
      if (!needle) return true;
      return (
        verse.reference.toLowerCase().includes(needle) ||
        verse.text.toLowerCase().includes(needle) ||
        verse.translation.toLowerCase().includes(needle)
      );
    });
  }, [q, theme, verses]);

  const toggleActive = async (verse: ClientVerse) => {
    try {
      const data = await api.patch<{ verse: ClientVerse }>(`/api/verses/${verse.id}`, { active: !verse.active });
      setVerses((prev) => prev.map((row) => (row.id === verse.id ? data.verse : row)));
      notify(verse.active ? "Verset désactivé (exclu de la sélection automatique)" : "Verset réactivé");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const remove = async (verse: ClientVerse) => {
    if (!window.confirm(`Supprimer ${verse.reference} ?`)) return;
    try {
      await api.del(`/api/verses/${verse.id}`);
      setVerses((prev) => prev.filter((row) => row.id !== verse.id));
      notify("Verset supprimé");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const reseed = async () => {
    setBusy(true);
    try {
      const data = await api.post<{ added: number }>("/api/verses/reseed");
      notify(data.added ? `${data.added} verset(s) du fonds par défaut restauré(s)` : "La banque est déjà complète");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {element}
      <SectionTitle
        title="Banque de versets bibliques"
        subtitle="Onze thèmes, sélection automatique par campagne, même verset conservé pour une personne à chaque consultation, évitement des répétitions inutiles."
        icon="book"
        action={
          <>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void reseed()}>
              {busy ? <Spinner className="h-4 w-4" /> : <Icon name="refresh" className="h-4 w-4" />} Restaurer le fonds
            </button>
            <button type="button" className="btn btn-gold" onClick={() => setEditing("new")}>
              <Icon name="plus" className="h-4 w-4" /> Ajouter un verset
            </button>
          </>
        }
      />

      <div className="panel mb-5 space-y-3 p-4 text-xs leading-relaxed text-cream/65">
        <p className="flex items-start gap-2">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
          <span>
            Traduction utilisée par défaut : <span className="text-gold-200">Louis Segond 1910</span>, dans le domaine
            public — sa réutilisation, son intégration et sa distribution sont libres, y compris dans une application.
            Pour toute autre traduction (Segond 21, Bible du Semeur, TOB, Français courant…), vérifiez la licence de
            l'éditeur et renseignez le champ « licence » du verset : la plupart sont protégées et exigent une
            autorisation écrite.
          </span>
        </p>
        <p className="flex flex-wrap gap-2 pt-1">
          {THEMES.map((item) => (
            <span key={item.id} className="badge badge-muted">
              {item.emoji} {item.label} · {counts[item.id] ?? 0}
            </span>
          ))}
        </p>
      </div>

      <div className="panel mb-5 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <span className="label">Recherche</span>
          <input className="input" placeholder="Référence, mot du texte, traduction…" value={q} onChange={(event) => setQ(event.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={cn("btn btn-sm", theme === "all" ? "btn-gold" : "btn-ghost")} onClick={() => setTheme("all")}>
            Tous ({verses.length})
          </button>
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn("btn btn-sm", theme === item.id ? "btn-gold" : "btn-ghost")}
              onClick={() => setTheme(item.id)}
            >
              {item.label} ({counts[item.id] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="panel flex items-center justify-center gap-3 py-16 text-cream/60">
          <Spinner className="h-5 w-5" /> Chargement de la banque…
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon="book" title="Aucun verset" description="Modifiez votre recherche ou ajoutez un verset à la banque." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((verse) => (
            <article key={verse.id} className={cn("panel p-5", !verse.active && "opacity-60")}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="badge badge-gold">
                  {THEMES.find((item) => item.id === verse.theme)?.emoji}{" "}
                  {THEMES.find((item) => item.id === verse.theme)?.label ?? verse.theme}
                </span>
                <span className={cn("badge", verse.active ? "badge-green" : "badge-muted")}>
                  {verse.active ? "Actif" : "Désactivé"}
                </span>
                <span className="badge badge-muted">{verse.translation}</span>
              </div>
              <p className="serif text-lg leading-relaxed text-cream/90">« {verse.text} »</p>
              <p className="serif mt-2 text-lg font-semibold text-gold-300">{verse.reference}</p>
              <p className="mt-1 text-[0.68rem] text-cream/40">{verse.license}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(verse)}>
                  <Icon name="edit" className="h-3.5 w-3.5" /> Modifier
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void toggleActive(verse)}>
                  <Icon name={verse.active ? "close" : "check"} className="h-3.5 w-3.5" />
                  {verse.active ? "Désactiver" : "Activer"}
                </button>
                <button type="button" className="btn btn-danger btn-sm ml-auto" onClick={() => void remove(verse)}>
                  <Icon name="trash" className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing ? (
        <VerseFormModal
          verse={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            notify("Verset enregistré");
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function VerseFormModal({
  verse,
  onClose,
  onSaved,
}: {
  verse: ClientVerse | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [theme, setTheme] = useState(verse?.theme ?? THEMES[0].id);
  const [reference, setReference] = useState(verse?.reference ?? "");
  const [text, setText] = useState(verse?.text ?? "");
  const [translation, setTranslation] = useState(verse?.translation ?? DEFAULT_TRANSLATION);
  const [license, setLicense] = useState(verse?.license ?? DEFAULT_LICENSE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (verse) {
        await api.patch(`/api/verses/${verse.id}`, { theme, reference, text, translation, license });
      } else {
        await api.post("/api/verses", { theme, reference, text, translation, license });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={verse ? `Modifier ${verse.reference}` : "Ajouter un verset"}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" form="verse-form" className="btn btn-gold" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />} Enregistrer
          </button>
        </>
      }
    >
      <form id="verse-form" className="space-y-4" onSubmit={submit}>
        <Field label="Thème *">
          <select className="select" value={theme} onChange={(event) => setTheme(event.target.value)}>
            {THEMES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} — {item.hint}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Référence biblique *">
          <input className="input" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Jérémie 29:11" required />
        </Field>
        <Field label="Texte *">
          <textarea className="textarea min-h-28" value={text} onChange={(event) => setText(event.target.value)} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Traduction">
            <input className="input" value={translation} onChange={(event) => setTranslation(event.target.value)} />
          </Field>
          <Field label="Licence / conditions d'utilisation">
            <input className="input" value={license} onChange={(event) => setLicense(event.target.value)} />
          </Field>
        </div>
        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      </form>
    </Modal>
  );
}
