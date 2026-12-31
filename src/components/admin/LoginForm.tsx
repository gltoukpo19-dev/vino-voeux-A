"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui";
import { api } from "@/lib/client-api";

export function LoginForm({ logoUrl, ministryName }: { logoUrl: string; ministryName: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("admin@vino-esvi.org");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/login", { email, password });
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible");
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="panel anim-rise p-7 sm:p-9">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoUrl}
            alt="Logo officiel du ministère"
            width={80}
            height={80}
            loading="eager"
            className="h-20 w-20 rounded-full object-contain aspect-square gold-ring anim-glow bg-night-950 shadow-xl"
          />
          <h1 className="serif mt-5 text-3xl font-semibold text-cream">Espace administrateur</h1>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-gold-300/70">VINO Vœux</p>
          <p className="mt-3 text-sm text-cream/60">{ministryName}</p>
        </div>

        <form className="mt-7 space-y-4" onSubmit={submit}>
          <label className="block">
            <span className="label">Adresse e-mail</span>
            <div className="relative">
              <Icon name="mail" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40" />
              <input
                className="input pl-9"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@vino-esvi.org"
                required
              />
            </div>
          </label>

          <label className="block">
            <span className="label">Mot de passe</span>
            <div className="relative">
              <Icon name="lock" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream/40" />
              <input
                className="input pl-9"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••••"
                required
              />
            </div>
          </label>

          {error ? (
            <p className="flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-950/40 px-3 py-2 text-sm text-red-200">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          ) : null}

          <button type="submit" className="btn btn-gold w-full py-3" disabled={busy}>
            {busy ? <span className="anim-spin h-4 w-4 rounded-full border-2 border-night-900/40 border-t-night-900" /> : null}
            <Icon name={busy ? "refresh" : "logout"} className={busy ? "hidden" : "h-4 w-4"} />
            {busy ? "Connexion…" : "Se connecter"}
          </button>
        </form>

        <div className="mt-5 border-t border-white/8 pt-4 text-center">
          <button type="button" className="text-xs text-cream/50 underline-offset-4 hover:text-gold-200 hover:underline" onClick={() => setShowHint((v) => !v)}>
            {showHint ? "Masquer" : "Première connexion ?"} Identifiants par défaut
          </button>
          {showHint ? (
            <p className="mt-2 text-xs leading-relaxed text-cream/55">
              E-mail : <code className="text-gold-200">admin@vino-esvi.org</code>
              <br />
              Mot de passe : <code className="text-gold-200">VINO-ESVI-2026</code>
              <br />
              Personnalisez-les via <code>ADMIN_EMAIL</code> / <code>ADMIN_PASSWORD</code> avant le premier démarrage,
              puis changez le mot de passe dans <span className="text-gold-200">Paramètres → Sécurité</span>.
            </p>
          ) : null}
        </div>
      </div>

      <p className="mt-5 text-center text-[0.7rem] leading-relaxed text-cream/40">
        Accès réservé à l'administrateur de la campagne. Les destinataires ouvrent leur carte via leur lien personnel,
        sans compte ni installation.
        <br />
        Auteur et concepteur : Guy Landry Toukpo-Berger · Ministère VINO-ESVI
      </p>
    </div>
  );
}
