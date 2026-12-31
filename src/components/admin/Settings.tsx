"use client";

import { useEffect, useState } from "react";
import { Field, Icon, SectionTitle, Spinner, useToast } from "@/components/ui";
import { api } from "@/lib/client-api";
import type { ClientSettings } from "@/lib/client-types";
import { DEFAULT_WHATSAPP_TEMPLATE } from "@/lib/whatsapp";

export function SettingsPanel({ initial }: { initial: ClientSettings }) {
  const [settings, setSettings] = useState<ClientSettings>(initial);
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const [dataBusy, setDataBusy] = useState<string | null>(null);
  const { notify, element } = useToast();

  useEffect(() => setSettings(initial), [initial]);

  const save = async () => {
    setBusy(true);
    try {
      const data = await api.post<{ settings: ClientSettings }>("/api/settings", settings);
      setSettings(data.settings);
      notify("Paramètres enregistrés");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setBusy(false);
    }
  };

  const uploadLogo = async (file: File) => {
    setLogoBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", "logo");
      form.set("title", `Logo officiel — ${file.name}`);
      const data = await api.post<{ settings: ClientSettings }>("/api/settings/logo", form);
      setSettings(data.settings);
      notify("Logo officiel installé et enregistré en base de données : il reste conservé de manière permanente");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Logo refusé par le contrôle", "error");
    } finally {
      setLogoBusy(false);
    }
  };

  const resetLogo = async () => {
    if (!window.confirm("Restaurer le logo officiel par défaut du ministère ?")) return;
    setLogoBusy(true);
    try {
      const data = await api.post<{ settings: ClientSettings }>("/api/settings/logo/reset");
      setSettings(data.settings);
      notify("Logo par défaut restauré");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setLogoBusy(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.next.length < 8) {
      notify("Le nouveau mot de passe doit contenir au moins 8 caractères", "error");
      return;
    }
    if (password.next !== password.confirm) {
      notify("La confirmation ne correspond pas", "error");
      return;
    }
    setPwBusy(true);
    try {
      await api.post("/api/settings/password", { currentPassword: password.current, newPassword: password.next });
      notify("Mot de passe modifié");
      setPassword({ current: "", next: "", confirm: "" });
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setPwBusy(false);
    }
  };

  const reseedVerses = async () => {
    setDataBusy("verses");
    try {
      const data = await api.post<{ added: number }>("/api/settings/reseed");
      notify(data.added ? `${data.added} verset(s) du fonds par défaut ajouté(s)` : "Banque déjà complète");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setDataBusy(null);
    }
  };

  const resetDemo = async () => {
    if (!window.confirm("Supprimer TOUTES les campagnes et leurs destinataires ? Les médias et la banque de versets sont conservés.")) return;
    setDataBusy("demo");
    try {
      await api.post("/api/settings/demo-reset");
      notify("Données de démonstration supprimées");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur", "error");
    } finally {
      setDataBusy(null);
    }
  };

  return (
    <div>
      {element}
      <SectionTitle
        title="Paramètres"
        subtitle="Identité du ministère, logo officiel, expéditeur par défaut, modèle WhatsApp, sécurité et données."
        icon="settings"
      />

      <div className="grid gap-5 xl:grid-cols-2">
        {/* ---------- Logo officiel ---------- */}
        <section className="panel p-6">
          <h2 className="serif mb-1 text-2xl text-cream">Logo officiel du ministère</h2>
          <p className="mb-4 text-sm text-cream/55">
            Le logo s'affiche dans l'espace administrateur, sur la page de connexion et en tête de chaque carte de vœux.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={settings.logoData || settings.logoUrl}
                alt="Logo du ministère VINO-ESVI"
                className="h-28 w-28 rounded-full object-cover gold-ring anim-glow mx-auto"
              />
              <p className="mt-2 text-xs text-cream/45">Aperçu actuel</p>
              {settings.logoData ? (
                <span className="badge badge-green mt-1 text-[0.65rem]">
                  ✓ Enregistré en base PostgreSQL
                </span>
              ) : (
                <span className="badge badge-muted mt-1 text-[0.65rem]">
                  Logo standard par défaut
                </span>
              )}
            </div>
            <div className="min-w-[220px] flex-1 space-y-3">
              <label className="btn btn-gold w-full cursor-pointer text-xs">
                {logoBusy ? <Spinner className="h-4 w-4" /> : <Icon name="upload" className="h-4 w-4" />}
                {logoBusy ? "Enregistrement permanent..." : "Téléverser votre logo officiel (PNG, JPG, SVG)"}
                <input
                  type="file"
                  accept="image/*,.png,.jpg,.jpeg,.webp,.svg"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadLogo(file);
                    event.target.value = "";
                  }}
                />
              </label>

              <Field label="…ou coller l'adresse web / lien externe de votre logo">
                <input
                  className="input text-xs font-mono"
                  value={
                    settings.logoUrl.startsWith("data:")
                      ? "/api/branding/logo"
                      : settings.logoUrl
                  }
                  onChange={(event) => setSettings({ ...settings, logoUrl: event.target.value })}
                  placeholder="https://.../mon-logo-officiel.png ou /branding/vino-esvi-logo.png"
                />
              </Field>
              <button
                type="button"
                className="btn btn-ghost w-full text-xs"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const res = await api.post<{ settings: ClientSettings }>("/api/settings/logo", {
                      url: settings.logoUrl,
                    });
                    setSettings(res.settings);
                    notify("Logo officiel mis à jour avec succès !");
                  } catch (err) {
                    notify(err instanceof Error ? err.message : "Erreur", "error");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Icon name="check" className="h-4 w-4" /> Enregistrer cette adresse comme logo officiel
              </button>

              {settings.logoData ? (
                <button
                  type="button"
                  className="btn btn-ghost w-full text-xs text-cream/60"
                  onClick={resetLogo}
                  disabled={logoBusy}
                >
                  <Icon name="refresh" className="h-3.5 w-3.5" />
                  Réinitialiser au logo par défaut
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-gold-400/25 bg-gold-400/6 p-4 text-xs leading-relaxed text-cream/70">
            <p className="mb-2 flex items-center gap-2 text-gold-200">
              <Icon name="info" className="h-4 w-4" /> Procédure rapide (logo original)
            </p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Placez le fichier original dans <code className="text-gold-200">public/branding/</code> (par exemple{" "}
                <code className="text-gold-200">vino-esvi-logo-original.png</code>).
              </li>
              <li>
                Renseignez ici le chemin <code className="text-gold-200">/branding/vino-esvi-logo-original.png</code> puis
                enregistrez — ou téléversez directement le fichier (contrôle automatique : PNG/JPG/WebP, 6 Mo max).
              </li>
              <li>
                Générez les icônes PWA : <code className="text-gold-200">icon-192.png</code>,{" "}
                <code className="text-gold-200">icon-512.png</code>, <code className="text-gold-200">maskable-512.png</code>{" "}
                et <code className="text-gold-200">apple-touch-icon.png</code> dans le même dossier.
              </li>
              <li>La procédure détaillée figure dans le guide d'installation.</li>
            </ol>
          </div>
        </section>

        {/* ---------- Identité ---------- */}
        <section className="panel space-y-4 p-6">
          <h2 className="serif text-2xl text-cream">Identité et expéditeur</h2>
          <Field label="Nom du ministère">
            <input
              className="input"
              value={settings.ministryName}
              onChange={(event) => setSettings({ ...settings, ministryName: event.target.value })}
            />
          </Field>
          <Field label="Sigle affiché">
            <input
              className="input"
              value={settings.ministryShortName}
              onChange={(event) => setSettings({ ...settings, ministryShortName: event.target.value })}
            />
          </Field>
          <Field label="Nom de l'expéditeur par défaut">
            <input
              className="input"
              value={settings.defaultSenderName}
              onChange={(event) => setSettings({ ...settings, defaultSenderName: event.target.value })}
            />
          </Field>
          <Field label="Signature personnalisée par défaut">
            <input
              className="input"
              value={settings.defaultSignature}
              onChange={(event) => setSettings({ ...settings, defaultSignature: event.target.value })}
            />
          </Field>
          <Field label="Indicatif international par défaut" hint="Utilisé lorsqu'un numéro local est saisi sans indicatif (ex. 229 pour le Bénin).">
            <input
              className="input"
              value={settings.defaultDialCode}
              onChange={(event) => setSettings({ ...settings, defaultDialCode: event.target.value.replace(/\D/g, "") })}
              inputMode="numeric"
            />
          </Field>
          <button type="button" className="btn btn-gold" disabled={busy} onClick={() => void save()}>
            {busy ? <Spinner className="h-4 w-4" /> : <Icon name="check" className="h-4 w-4" />} Enregistrer les paramètres
          </button>
        </section>

        {/* ---------- WhatsApp ---------- */}
        <section className="panel space-y-4 p-6">
          <h2 className="serif text-2xl text-cream">Modèle de message WhatsApp</h2>
          <p className="text-sm text-cream/55">
            Jetons : <code className="text-gold-200">{"{prenom} {nom} {lien} {expediteur} {annee} {campagne} {verset} {reference} {message}"}</code>
          </p>
          <textarea
            className="textarea min-h-40"
            value={settings.whatsappTemplate}
            onChange={(event) => setSettings({ ...settings, whatsappTemplate: event.target.value })}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setSettings({ ...settings, whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE })}>
              <Icon name="refresh" className="h-4 w-4" /> Modèle par défaut
            </button>
            <button type="button" className="btn btn-gold" disabled={busy} onClick={() => void save()}>
              <Icon name="check" className="h-4 w-4" /> Enregistrer
            </button>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/4 p-4">
            <p className="label">Aperçu</p>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-cream/85">
              {settings.whatsappTemplate
                .replace(/\{prenom\}/g, "Ruth")
                .replace(/\{nom\}/g, "Adjovi")
                .replace(/\{lien\}/g, "https://vino-voeux.app/v/abc123xyz9")
                .replace(/\{expediteur\}/g, settings.defaultSenderName || "VINO-ESVI")
                .replace(/\{annee\}/g, String(new Date().getFullYear() + 1))
                .replace(/\{campagne\}/g, "Vœux de Nouvel An")}
            </pre>
          </div>
        </section>

        {/* ---------- Sécurité & données ---------- */}
        <section className="space-y-5">
          <form className="panel space-y-4 p-6" onSubmit={changePassword}>
            <h2 className="serif text-2xl text-cream">Sécurité du compte administrateur</h2>
            <Field label="Mot de passe actuel">
              <input
                className="input"
                type="password"
                value={password.current}
                onChange={(event) => setPassword({ ...password, current: event.target.value })}
                autoComplete="current-password"
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nouveau mot de passe">
                <input
                  className="input"
                  type="password"
                  value={password.next}
                  onChange={(event) => setPassword({ ...password, next: event.target.value })}
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
              </Field>
              <Field label="Confirmation">
                <input
                  className="input"
                  type="password"
                  value={password.confirm}
                  onChange={(event) => setPassword({ ...password, confirm: event.target.value })}
                  autoComplete="new-password"
                  required
                />
              </Field>
            </div>
            <button type="submit" className="btn btn-gold" disabled={pwBusy}>
              {pwBusy ? <Spinner className="h-4 w-4" /> : <Icon name="lock" className="h-4 w-4" />} Changer le mot de passe
            </button>
            <p className="text-xs text-cream/45">
              Comptes créés à l'installation : <code className="text-gold-200">ADMIN_EMAIL</code> et{" "}
              <code className="text-gold-200">ADMIN_PASSWORD</code> (variables d'environnement), puis modifiables ici.
            </p>
          </form>

          <div className="panel space-y-3 p-6">
            <h2 className="serif text-2xl text-cream">Données et maintenance</h2>
            <button type="button" className="btn btn-ghost w-full" disabled={dataBusy === "verses"} onClick={() => void reseedVerses()}>
              {dataBusy === "verses" ? <Spinner className="h-4 w-4" /> : <Icon name="book" className="h-4 w-4" />}
              Restaurer le fonds de versets par défaut
            </button>
            <button type="button" className="btn btn-danger w-full" disabled={dataBusy === "demo"} onClick={() => void resetDemo()}>
              {dataBusy === "demo" ? <Spinner className="h-4 w-4" /> : <Icon name="trash" className="h-4 w-4" />}
              Supprimer les campagnes et destinataires (démo)
            </button>
          </div>

          <div className="panel space-y-2 p-6 text-xs leading-relaxed text-cream/60">
            <h2 className="serif text-xl text-cream">Application web progressive</h2>
            <p>
              VINO Vœux est installable : manifeste <code className="text-gold-200">/manifest.webmanifest</code>, service
              worker <code className="text-gold-200">/sw.js</code>, fonctionnement hors-ligne du shell applicatif. Les
              destinataires n'ont rien à installer : leur lien ouvre la carte dans le navigateur.
            </p>
            <p>
              Auteur et concepteur : <span className="text-gold-200">{settings.authorName}</span> — {settings.authorRole}.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
