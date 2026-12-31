"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui";
import { api } from "@/lib/client-api";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: IconName; group: string };

const NAV: NavItem[] = [
  { href: "/admin", label: "Tableau de bord", icon: "dashboard", group: "Pilotage" },
  { href: "/admin/statistiques", label: "Statistiques", icon: "chart", group: "Pilotage" },
  { href: "/admin/campaigns/nouvelle", label: "Nouvelle campagne", icon: "plus", group: "Création" },
  { href: "/admin/campaigns", label: "Mes campagnes", icon: "campaign", group: "Création" },
  { href: "/admin/destinataires", label: "Mes destinataires", icon: "users", group: "Distribution" },
  { href: "/admin/medias", label: "Bibliothèque multimédia", icon: "media", group: "Distribution" },
  { href: "/admin/versets", label: "Banque de versets", icon: "book", group: "Contenu" },
  { href: "/admin/parametres", label: "Paramètres", icon: "settings", group: "Contenu" },
];

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};

export function AdminShell({
  children,
  user,
  logoUrl,
  ministryShortName,
}: {
  children: ReactNode;
  user: { email: string; name: string };
  logoUrl: string;
  ministryShortName: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia?.("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const logout = async () => {
    setBusy(true);
    try {
      await api.post("/api/auth/logout");
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  };

  const groups = Array.from(new Set(NAV.map((item) => item.group)));

  return (
    <div className="bg-admin flex min-h-screen">
      {/* Barre latérale */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[278px] flex-col border-r border-gold-400/12 bg-night-950/95 backdrop-blur transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center gap-3 border-b border-gold-400/12 px-5 py-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoUrl}
            alt="Logo officiel du ministère"
            width={44}
            height={44}
            loading="eager"
            className="h-11 w-11 rounded-full object-contain aspect-square gold-ring bg-night-950"
          />
          <div className="min-w-0">
            <p className="serif text-lg font-semibold leading-tight text-cream">VINO Vœux</p>
            <p className="truncate text-[0.68rem] uppercase tracking-[0.18em] text-gold-300/70">{ministryShortName}</p>
          </div>
        </div>

        <nav className="scroll-slim flex-1 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group} className="mb-5">
              <p className="px-3 pb-2 text-[0.62rem] uppercase tracking-[0.22em] text-cream/35">{group}</p>
              <ul className="space-y-1">
                {NAV.filter((item) => item.group === group).map((item) => {
                  const active =
                    item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                          active
                            ? "border border-gold-400/35 bg-gold-400/12 text-gold-100"
                            : "border border-transparent text-cream/70 hover:bg-white/5 hover:text-cream",
                        )}
                      >
                        <Icon name={item.icon} className={cn("h-[18px] w-[18px]", active ? "text-gold-300" : "")} />
                        <span className="truncate">{item.label}</span>
                        {active ? <Icon name="chevronRight" className="ml-auto h-4 w-4 text-gold-300/70" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-gold-400/12 p-4">
          <Link href="/" className="btn btn-outline-gold w-full">
            <Icon name="arrowLeft" className="h-4 w-4" />
            Retour — quitter l'administration
          </Link>
          {installEvent && !installed ? (
            <button
              type="button"
              className="btn btn-outline-gold w-full"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice;
                setInstallEvent(null);
              }}
            >
              <Icon name="download" className="h-4 w-4" />
              Installer l'application
            </button>
          ) : null}
          <Link href="/guide" className="btn btn-ghost w-full">
            <Icon name="file" className="h-4 w-4" />
            Guide d'installation
          </Link>
          <button type="button" className="btn btn-danger w-full" onClick={logout} disabled={busy}>
            <Icon name="logout" className="h-4 w-4" />
            {busy ? "Déconnexion…" : "Se déconnecter"}
          </button>
          <p className="pt-1 text-center text-[0.65rem] leading-relaxed text-cream/35">
            Auteur et concepteur : Guy Landry Toukpo-Berger
            <br />
            Ministère VINO-ESVI
          </p>
        </div>
      </aside>

      {open ? (
        <button
          type="button"
          aria-label="Fermer le menu"
          className="fixed inset-0 z-30 bg-night-950/70 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      {/* Zone principale */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[278px]">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-gold-400/12 bg-night-950/85 px-4 py-3 backdrop-blur-md sm:px-7">
          <button
            type="button"
            className="btn btn-ghost btn-sm lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label="Ouvrir le menu"
          >
            <Icon name={open ? "close" : "dashboard"} className="h-4 w-4" />
          </button>
          <Link
            href="/"
            className="btn btn-ghost btn-sm"
            title="Retour à l'accueil du site — sortir de l'espace administrateur"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
            <span className="hidden sm:inline">Accueil</span>
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-cream/80">Espace administrateur</p>
            <p className="truncate text-xs text-cream/45">{pathname}</p>
          </div>
          {installed ? <span className="badge badge-gold hidden sm:inline-flex">PWA installée</span> : null}
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gold-400/20 text-xs font-semibold text-gold-200">
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="hidden leading-tight sm:block">
              <p className="max-w-[160px] truncate text-xs text-cream">{user.name}</p>
              <p className="max-w-[160px] truncate text-[0.65rem] text-cream/45">{user.email}</p>
            </div>
          </div>
        </header>
        <main className="scroll-slim min-w-0 flex-1 px-4 py-7 sm:px-7">{children}</main>
      </div>
    </div>
  );
}
