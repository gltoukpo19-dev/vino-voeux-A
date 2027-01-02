"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  EmptyState,
  Field,
  Icon,
  Modal,
  SectionTitle,
  Spinner,
  useToast,
} from "@/components/ui";
import { api, copyText } from "@/lib/client-api";
import type { ClientVerse } from "@/lib/client-types";
import {
  BIBLE_TRANSLATIONS,
  DEFAULT_LICENSE,
  DEFAULT_TRANSLATION,
  THEMES,
  getTranslationInfo,
  normalizeReference,
} from "@/lib/verse-bank";
import { cn } from "@/lib/utils";

type ViewMode = "cards" | "comparator";

export function VerseBank() {
  const [verses, setVerses] = useState<ClientVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState("all");
  const [translationFilter, setTranslationFilter] = useState("all");
  const [q, setQ] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [editing, setEditing] = useState<ClientVerse | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { notify, element } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<{ verses: ClientVerse[] }>("/api/verses");
      setVerses(data.verses);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur de chargement", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  // Statistiques par thème
  const themeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    verses.forEach((verse) => {
      map[verse.theme] = (map[verse.theme] ?? 0) + 1;
    });
    return map;
  }, [verses]);

  // Statistiques par traduction
  const translationCounts = useMemo(() => {
    const map: Record<string, number> = {};
    verses.forEach((verse) => {
      const info = getTranslationInfo(verse.translation);
      map[info.id] = (map[info.id] ?? 0) + 1;
    });
    return map;
  }, [verses]);

  // Filtrage combiné (thème, traduction, recherche textuelle)
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return verses.filter((verse) => {
      if (theme !== "all" && verse.theme !== theme) return false;
      if (translationFilter !== "all") {
        const info = getTranslationInfo(verse.translation);
        if (info.id !== translationFilter) return false;
      }
      if (!needle) return true;
      return (
        verse.reference.toLowerCase().includes(needle) ||
        verse.text.toLowerCase().includes(needle) ||
        verse.translation.toLowerCase().includes(needle)
      );
    });
  }, [q, theme, translationFilter, verses]);

  // Regroupement comparatif multi-traductions (par référence biblique)
  const comparativeGroups = useMemo(() => {
    const groups = new Map<
      string,
      { reference: string; theme: string; versions: ClientVerse[] }
    >();

    filtered.forEach((verse) => {
      const key = `${verse.theme}::${normalizeReference(verse.reference)}`;
      const existing = groups.get(key);
      if (existing) {
        existing.versions.push(verse);
      } else {
        groups.set(key, {
          reference: verse.reference,
          theme: verse.theme,
          versions: [verse],
        });
      }
    });

    return Array.from(groups.values()).sort((a, b) =>
      a.reference.localeCompare(b.reference, "fr"),
    );
  }, [filtered]);

  const toggleActive = async (verse: ClientVerse) => {
    try {
      const data = await api.patch<{ verse: ClientVerse }>(`/api/verses/${verse.id}`, {
        active: !verse.active,
      });
      setVerses((prev) => prev.map((row) => (row.id === verse.id ? data.verse : row)));
      notify(
        verse.active
          ? "Verset désactivé (exclu de la sélection automatique)"
          : "Verset réactivé dans la sélection automatique",
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    }
  };

  const remove = async (verse: ClientVerse) => {
    if (!window.confirm(`Supprimer « ${verse.reference} » (${verse.translation}) ?`)) return;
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
      notify(
        data.added
          ? `${data.added} verset(s) multi-traductions (Bible de Jérusalem, Semeur, Segond) ajouté(s)`
          : "Toutes les traductions de référence sont déjà présentes dans la banque",
      );
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (text: string, id: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      notify("Verset copié dans le presse-papier");
    }
  };

  return (
    <div>
      {element}
      <SectionTitle
        title="Banque de versets bibliques multi-traductions"
        subtitle="Approfondissez les passages selon différentes versions : Louis Segond 1910 (LSG), Bible de Jérusalem (BJ), Bible du Semeur (BDS) et Segond 21 (S21). Sélection automatique équilibrée et anti-répétition."
        icon="book"
        action={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => void reseed()}
              title="Ajoute les versets manquants sans toucher à vos versets personnalisés"
            >
              {busy ? <Spinner className="h-4 w-4" /> : <Icon name="refresh" className="h-4 w-4" />}
              <span>Enrichir / Réinitialiser le fonds</span>
            </button>
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => setEditing("new")}
            >
              <Icon name="plus" className="h-4 w-4" />
              <span>Ajouter un verset</span>
            </button>
          </>
        }
      />

      {/* ============================================================ */}
      {/*  TABLEAU DE BORD DES TRADUCTIONS DISPONIBLES                 */}
      {/* ============================================================ */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BIBLE_TRANSLATIONS.map((tr) => {
          const count = translationCounts[tr.id] ?? 0;
          const isSelected = translationFilter === tr.id;
          return (
            <button
              key={tr.id}
              type="button"
              onClick={() =>
                setTranslationFilter((prev) => (prev === tr.id ? "all" : tr.id))
              }
              className={cn(
                "panel-soft flex flex-col p-3.5 text-left transition-all",
                isSelected
                  ? "border-gold-400 bg-gold-400/15 ring-2 ring-gold-400/30"
                  : "hover:border-gold-400/40 hover:bg-white/[0.04]",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn("badge text-xs font-semibold", tr.badgeClass)}>
                  {tr.code}
                </span>
                <span className="serif text-xl font-bold text-cream">{count}</span>
              </div>
              <p className="serif mt-2 font-semibold text-cream text-sm">{tr.name}</p>
              <p className="mt-0.5 line-clamp-2 text-[0.7rem] text-cream/50 leading-relaxed">
                {tr.description}
              </p>
              <span className="mt-2 text-[0.62rem] text-cream/40 uppercase tracking-wider">
                {tr.isPublicDomain ? "Domaine public" : `© ${tr.publisher}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/*  CADRE LÉGAL ET DROITS D'UTILISATION                         */}
      {/* ============================================================ */}
      <div className="panel mb-6 border border-gold-400/20 bg-gradient-to-r from-night-850 to-night-950 p-4 text-xs leading-relaxed text-cream/75">
        <div className="flex items-start gap-2.5">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
          <div className="space-y-1">
            <p className="font-semibold text-gold-200 text-[0.78rem]">
              Sources autorisées & mentions de droits d&apos;auteur
            </p>
            <p className="text-cream/65 text-[0.72rem]">
              • <strong className="text-cream">Louis Segond 1910 (LSG)</strong> : Domaine public — reproduction et intégration libres sans redevance.
              <br />
              • <strong className="text-cream">Bible de Jérusalem (BJ)</strong> : © Les Éditions du Cerf, Paris — Courtes citations autorisées à des fins liturgiques, de méditation et d&apos;édification.
              <br />
              • <strong className="text-cream">Bible du Semeur (BDS)</strong> : Texte copyright © 1992, 1999, 2015 Biblica, Inc. — Courtes citations autorisées selon les directives d&apos;usage loyal (jusqu&apos;à 500 versets sans autorisation écrite préalable).
              <br />
              • <strong className="text-cream">Segond 21 (S21)</strong> : Texte copyright © 2007 Société Biblique de Genève — Courtes citations autorisées avec mention de source.
            </p>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/*  BARRE D'OUTILS : RECHERCHE, FILTRE TRADUCTION, MODE COMPARATEUR */}
      {/* ============================================================ */}
      <div className="panel mb-5 space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Bascule du mode d'affichage */}
          <div className="flex rounded-xl bg-black/40 p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={cn(
                "btn btn-sm text-xs font-semibold transition-all",
                viewMode === "cards"
                  ? "btn-gold shadow"
                  : "text-cream/70 hover:bg-white/10 hover:text-cream",
              )}
            >
              <Icon name="book" className="h-3.5 w-3.5" />
              <span>Vue Cartes ({filtered.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("comparator")}
              className={cn(
                "btn btn-sm text-xs font-semibold transition-all",
                viewMode === "comparator"
                  ? "btn-gold shadow"
                  : "text-cream/70 hover:bg-white/10 hover:text-cream",
              )}
              title="Compare les passages côte à côte selon différentes versions bibliques"
            >
              <Icon name="sparkles" className="h-3.5 w-3.5" />
              <span>Mode Comparateur Multi-Traductions ({comparativeGroups.length} passages)</span>
            </button>
          </div>

          {/* Filtres par traduction */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-cream/50 font-medium mr-1">Version :</span>
            <button
              type="button"
              onClick={() => setTranslationFilter("all")}
              className={cn(
                "btn btn-sm text-xs",
                translationFilter === "all" ? "btn-gold" : "btn-ghost",
              )}
            >
              Toutes ({verses.length})
            </button>
            {BIBLE_TRANSLATIONS.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => setTranslationFilter(tr.id)}
                className={cn(
                  "btn btn-sm text-xs",
                  translationFilter === tr.id ? "btn-gold" : "btn-ghost",
                )}
              >
                {tr.shortLabel} ({translationCounts[tr.id] ?? 0})
              </button>
            ))}
          </div>
        </div>

        {/* Ligne 2 : Recherche et filtre par thème */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40"
            />
            <input
              className="input pl-9 text-xs"
              placeholder="Rechercher par référence, mot-clé, texte..."
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
          </div>

          {/* Filtres de thèmes en pilules */}
          <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTheme("all")}
              className={cn(
                "btn btn-sm text-[0.72rem]",
                theme === "all" ? "btn-outline-gold" : "btn-ghost",
              )}
            >
              Tous les thèmes
            </button>
            {THEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                className={cn(
                  "btn btn-sm text-[0.72rem]",
                  theme === item.id ? "btn-outline-gold" : "btn-ghost",
                )}
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
                <span className="ml-1 opacity-60">({themeCounts[item.id] ?? 0})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/*  CONTENU : VUE COMPARATIVE OU VUE CARTES                     */}
      {/* ============================================================ */}
      {loading ? (
        <div className="panel flex items-center justify-center gap-3 py-20 text-cream/60">
          <Spinner className="h-6 w-6 text-gold-300" />
          <span className="serif text-lg text-cream">Chargement des versets...</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="book"
          title="Aucun verset trouvé"
          description="Modifiez vos critères de recherche ou cliquez sur « Enrichir / Réinitialiser le fonds » pour charger toutes les traductions."
        />
      ) : viewMode === "comparator" ? (
        /* ------------------------------------------------------------ */
        /*  MODE COMPARATEUR MULTI-TRADUCTIONS (VUE SYNOPTIQUE)        */
        /* ------------------------------------------------------------ */
        <div className="space-y-6">
          <div className="panel-soft flex items-center justify-between p-3 text-xs text-cream/70">
            <p>
              💡 <strong>Mode approfondissement biblique :</strong> comparez les nuances de vocabulaire et la poésie des passages entre la Bible de Jérusalem, la Bible du Semeur et Louis Segond.
            </p>
            <span className="badge badge-gold">{comparativeGroups.length} passages comparés</span>
          </div>

          {comparativeGroups.map((group) => {
            const themeObj = THEMES.find((t) => t.id === group.theme);
            return (
              <article
                key={`${group.theme}-${group.reference}`}
                className="panel overflow-hidden border border-gold-400/25 p-5 shadow-lg"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gold-400/15 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold-400/20 text-gold-300 font-serif font-bold">
                      {themeObj?.emoji ?? "✦"}
                    </span>
                    <div>
                      <h3 className="serif text-xl font-bold text-cream tracking-wide">
                        {group.reference}
                      </h3>
                      <p className="text-[0.72rem] text-gold-200/80">
                        Thème : {themeObj?.label ?? group.theme}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="badge badge-muted text-xs">
                      {group.versions.length} version(s) disponible(s)
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-xs"
                      onClick={() =>
                        setEditing({
                          id: "",
                          theme: group.theme,
                          reference: group.reference,
                          text: "",
                          translation: "Bible de Jérusalem",
                          license: "",
                          active: true,
                        })
                      }
                      title="Ajouter une autre version pour ce même passage"
                    >
                      <Icon name="plus" className="h-3.5 w-3.5" />
                      <span>Ajouter une version</span>
                    </button>
                  </div>
                </div>

                {/* Colonnes parallèles de comparaison */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {group.versions.map((v) => {
                    const info = getTranslationInfo(v.translation);
                    return (
                      <div
                        key={v.id}
                        className={cn(
                          "panel-soft flex flex-col justify-between p-4 border transition-all",
                          !v.active && "opacity-60",
                        )}
                      >
                        <div>
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <span className={cn("badge text-xs font-semibold", info.badgeClass)}>
                              {info.name}
                            </span>
                            <span
                              className={cn(
                                "badge text-[0.65rem]",
                                v.active ? "badge-green" : "badge-muted",
                              )}
                            >
                              {v.active ? "Actif" : "Désactivé"}
                            </span>
                          </div>

                          <blockquote className="serif text-[0.98rem] leading-relaxed text-cream/90 italic">
                            « {v.text} »
                          </blockquote>
                        </div>

                        <div className="mt-4 border-t border-white/5 pt-2.5">
                          <p className="text-[0.65rem] text-cream/40 truncate" title={v.license}>
                            {v.license}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-xs !px-2"
                              onClick={() => void handleCopy(`« ${v.text} » (${v.reference} — ${v.translation})`, v.id)}
                              title="Copier le verset"
                            >
                              <Icon
                                name={copiedId === v.id ? "check" : "copy"}
                                className="h-3.5 w-3.5 text-gold-300"
                              />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-xs !px-2"
                              onClick={() => setEditing(v)}
                              title="Modifier"
                            >
                              <Icon name="edit" className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-xs !px-2"
                              onClick={() => void toggleActive(v)}
                              title={v.active ? "Désactiver ce verset" : "Activer ce verset"}
                            >
                              <Icon name={v.active ? "close" : "check"} className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm text-xs ml-auto !px-2"
                              onClick={() => void remove(v)}
                              title="Supprimer"
                            >
                              <Icon name="trash" className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* ------------------------------------------------------------ */
        /*  MODE CARTES STANDARD (TOUS LES VERSETS)                    */
        /* ------------------------------------------------------------ */
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((verse) => {
            const info = getTranslationInfo(verse.translation);
            const themeObj = THEMES.find((item) => item.id === verse.theme);
            return (
              <article
                key={verse.id}
                className={cn(
                  "panel flex flex-col justify-between p-5 border border-gold-400/15 transition-all hover:border-gold-400/40",
                  !verse.active && "opacity-60",
                )}
              >
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="badge badge-gold">
                      {themeObj?.emoji} {themeObj?.label ?? verse.theme}
                    </span>
                    <span className={cn("badge text-xs font-semibold", info.badgeClass)}>
                      {info.name}
                    </span>
                    <span
                      className={cn(
                        "badge text-xs",
                        verse.active ? "badge-green" : "badge-muted",
                      )}
                    >
                      {verse.active ? "Actif" : "Désactivé"}
                    </span>
                  </div>

                  <blockquote className="serif text-lg leading-relaxed text-cream/90">
                    « {verse.text} »
                  </blockquote>

                  <p className="serif mt-3 text-lg font-semibold text-gold-300">
                    {verse.reference}
                  </p>
                  <p className="mt-1 text-[0.68rem] text-cream/40 leading-relaxed">
                    {verse.license}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-3">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-xs !px-2"
                    onClick={() =>
                      void handleCopy(
                        `« ${verse.text} » (${verse.reference} — ${verse.translation})`,
                        verse.id,
                      )
                    }
                    title="Copier le verset"
                  >
                    <Icon
                      name={copiedId === verse.id ? "check" : "copy"}
                      className="h-3.5 w-3.5 text-gold-300"
                    />
                    <span>{copiedId === verse.id ? "Copié !" : "Copier"}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-xs"
                    onClick={() => {
                      setQ(verse.reference);
                      setViewMode("comparator");
                    }}
                    title="Comparer ce verset avec les autres traductions disponibles"
                  >
                    <Icon name="sparkles" className="h-3.5 w-3.5" />
                    <span>Comparer</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-xs"
                    onClick={() => setEditing(verse)}
                  >
                    <Icon name="edit" className="h-3.5 w-3.5" />
                    <span>Modifier</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-xs"
                    onClick={() => void toggleActive(verse)}
                  >
                    <Icon name={verse.active ? "close" : "check"} className="h-3.5 w-3.5" />
                    <span>{verse.active ? "Désactiver" : "Activer"}</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger btn-sm text-xs ml-auto !px-2"
                    onClick={() => void remove(verse)}
                  >
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal d'ajout / modification de verset */}
      {editing ? (
        <VerseFormModal
          verse={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            notify("Verset enregistré avec succès");
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  MODAL D'AJOUT ET MODIFICATION DE VERSET                           */
/* ------------------------------------------------------------------ */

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
  const [selectedTranslation, setSelectedTranslation] = useState<string>(
    verse?.translation ?? DEFAULT_TRANSLATION,
  );
  const [customTranslation, setCustomTranslation] = useState("");
  const [license, setLicense] = useState(verse?.license ?? DEFAULT_LICENSE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mise à jour automatique de la licence et mention légale lors du choix de la traduction
  const handleTranslationChange = (val: string) => {
    setSelectedTranslation(val);
    const matched = BIBLE_TRANSLATIONS.find((t) => t.name === val);
    if (matched) {
      setLicense(matched.license);
    } else if (val === "autre") {
      setLicense("Mention de copyright ou domaine public...");
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const finalTranslation =
      selectedTranslation === "autre"
        ? customTranslation.trim() || "Traduction personnalisée"
        : selectedTranslation;

    try {
      if (verse && verse.id) {
        await api.patch(`/api/verses/${verse.id}`, {
          theme,
          reference,
          text,
          translation: finalTranslation,
          license,
        });
      } else {
        await api.post("/api/verses", {
          theme,
          reference,
          text,
          translation: finalTranslation,
          license,
        });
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
      title={verse && verse.id ? `Modifier « ${verse.reference} »` : "Ajouter un verset biblique"}
      wide
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" form="verse-form" className="btn btn-gold" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />}
            <span>Enregistrer dans la banque</span>
          </button>
        </>
      }
    >
      <form id="verse-form" className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Thème du verset *">
            <select
              className="select text-xs"
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
            >
              {THEMES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.emoji} {item.label} — {item.hint}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Référence biblique *">
            <input
              className="input text-xs"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="ex: Jérémie 29:11, Jean 14:27..."
              required
            />
          </Field>
        </div>

        {/* Choix de la traduction avec auto-complétion des droits */}
        <div className="panel-soft p-4 space-y-3">
          <Field
            label="Traduction biblique *"
            hint="Sélectionnez l'une des versions intégrées de référence ou saisissez une version personnalisée."
          >
            <select
              className="select text-xs"
              value={
                BIBLE_TRANSLATIONS.some((t) => t.name === selectedTranslation)
                  ? selectedTranslation
                  : "autre"
              }
              onChange={(e) => handleTranslationChange(e.target.value)}
            >
              {BIBLE_TRANSLATIONS.map((tr) => (
                <option key={tr.id} value={tr.name}>
                  {tr.name} ({tr.code}) — {tr.publisher}
                </option>
              ))}
              <option value="autre">Autre traduction (personnalisée)</option>
            </select>
          </Field>

          {selectedTranslation === "autre" ? (
            <Field label="Nom de la traduction personnalisée *">
              <input
                className="input text-xs"
                value={customTranslation}
                onChange={(e) => setCustomTranslation(e.target.value)}
                placeholder="ex: Traduction Œcuménique de la Bible (TOB)..."
                required
              />
            </Field>
          ) : null}

          <Field
            label="Licence / Mention légale d'utilisation"
            hint="Cette mention garantit le respect de la propriété intellectuelle et des conditions de citation."
          >
            <input
              className="input text-xs"
              value={license}
              onChange={(event) => setLicense(event.target.value)}
              required
            />
          </Field>
        </div>

        <Field label="Texte intégral du verset *">
          <textarea
            className="textarea min-h-32 text-xs leading-relaxed"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Saisissez ou collez la parole biblique selon la version choisie..."
            required
          />
        </Field>

        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      </form>
    </Modal>
  );
}
