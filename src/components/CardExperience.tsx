"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StarField } from "@/components/StarField";
import { Icon } from "@/components/ui";
import { themeLabel } from "@/lib/verse-bank";
import { OFFICIAL_LOGO_DATA_URL } from "@/lib/branding-logo";
import { WebAudioAmbience } from "@/lib/web-audio";
import { cn } from "@/lib/utils";

export type CardData = {
  state: "ok" | "expired" | "not_started" | "not_found";
  recipient: { firstName: string; lastName: string; personalMessage: string | null };
  campaign: {
    id: string;
    name: string;
    year: number;
    senderName: string;
    signature: string;
    defaultMessage: string;
    mediaMode: string;
    backgroundStyle: string;
    accentColor: string;
    startDate: string | null;
    endDate: string | null;
  };
  verse: { reference: string; text: string; theme: string; translation: string } | null;
  media: {
    photo: string | null;
    video: string | null;
    audio: string | null;
    logo: string | null;
    photoTitle: string | null;
  };
  view: { count: number };
};

function track(token: string, event: string) {
  if (typeof fetch === "undefined") return;
  fetch(`/api/v/${token}/view`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => undefined);
}

export function CardExperience({ token, card }: { token: string; card: CardData }) {
  const [phase, setPhase] = useState<"intro" | "story">(card.state === "ok" ? "intro" : "story");
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [audioFailed, setAudioFailed] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [videoOk, setVideoOk] = useState(true);

  // Logo avec repli automatique vers l'emblème officiel original (data URL garanti sans 404)
  const [logoSrc, setLogoSrc] = useState<string>(
    card.media.logo || OFFICIAL_LOGO_DATA_URL,
  );

  // Photo avec repli automatique si le lien du serveur est brisé ou manquant
  const [photoSrc, setPhotoSrc] = useState<string>(
    card.media.photo || "/demo/carte-etoiles.jpg",
  );
  const [photoHidden, setPhotoHidden] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const messageRef = useRef<HTMLDivElement | null>(null);
  // Sans JavaScript (ou avant hydratation), la fiche est rendue intégralement :
  // le contenu reste donc lisible quelle que soit la qualité de la connexion.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const showPhoto = card.campaign.mediaMode !== "video" && !photoHidden && Boolean(photoSrc);
  const showVideo = card.campaign.mediaMode !== "photo" && Boolean(card.media.video) && videoOk;
  const paragraphs = useMemo(
    () =>
      (card.recipient.personalMessage?.trim()
        ? [card.recipient.personalMessage.trim(), card.campaign.defaultMessage.trim()].filter(Boolean)
        : [card.campaign.defaultMessage.trim()]).filter((text) => text.length > 0),
    [card.campaign.defaultMessage, card.recipient.personalMessage],
  );

  /* Révélation progressive des séquences de la fiche */
  useEffect(() => {
    if (phase !== "story") return;
    if (stage >= 5) return;
    const timers = [600, 1500, 2400, 3300, 4200];
    const timeout = setTimeout(() => setStage((value) => value + 1), timers[stage] ?? 900);
    return () => clearTimeout(timeout);
  }, [phase, stage]);

  useEffect(() => {
    if (phase === "story" && stage === 3 && card.verse) track(token, "verse");
  }, [phase, stage, card.verse, token]);

  const startAudio = useCallback(async () => {
    setAudioFailed(false);
    const audio = audioRef.current;
    if (audio && card.media.audio) {
      try {
        audio.volume = volume;
        audio.muted = false;
        await audio.play();
        setPlaying(true);
        setMuted(false);
        track(token, "music");
        return;
      } catch (err) {
        console.warn("[audio] Autoplay restreint par la politique mobile du navigateur :", err);
      }
    }

    // Repli sacré garanti : synthétiseur céleste Web Audio API
    const started = WebAudioAmbience.start(volume);
    if (started) {
      setPlaying(true);
      setMuted(false);
      track(token, "music");
    }
  }, [card.media.audio, token, volume]);

  const toggleAudio = useCallback(async () => {
    const audio = audioRef.current;

    // Si la musique est déjà en cours de lecture : mettre en pause
    if (playing) {
      if (audio && !audio.paused) {
        audio.pause();
      }
      WebAudioAmbience.pause();
      setPlaying(false);
      return;
    }

    // Sinon : démarrer la musique
    setAudioFailed(false);

    // 1. Essai de lecture du fichier audio sélectionné pour la campagne
    if (audio && card.media.audio) {
      try {
        audio.volume = volume;
        audio.muted = false;
        await audio.play();
        setPlaying(true);
        setMuted(false);
        track(token, "music");
        return;
      } catch (err) {
        console.warn("[audio] Tentative de rechargement du flux audio...", err);
        try {
          audio.load();
          await audio.play();
          setPlaying(true);
          setMuted(false);
          track(token, "music");
          return;
        } catch (err2) {
          console.warn("[audio] Flux HTML5 indisponible, basculement vers synthétiseur Web Audio...", err2);
        }
      }
    }

    // 2. Basculement garanti vers Web Audio API : active une ambiance sacrée et chaleureuse sans faille
    const started = WebAudioAmbience.start(volume);
    if (started) {
      setPlaying(true);
      setMuted(false);
      track(token, "music");
    } else {
      setAudioFailed(true);
      setPlaying(false);
    }
  }, [card.media.audio, playing, token, volume]);

  const toggleMute = useCallback(() => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    const audio = audioRef.current;
    if (audio) {
      audio.muted = nextMuted;
    }
    WebAudioAmbience.setVolume(nextMuted ? 0 : volume);
  }, [muted, volume]);

  const openCard = useCallback(() => {
    setPhase("story");
    setStage(1);
    track(token, "reveal");
    void startAudio();
  }, [startAudio, token]);

  const skipAnimation = () => setStage(6);

  const revealed = (index: number) => !mounted || (phase === "story" && stage >= index);

  /* ---------------- Carte expirée / pas encore ouverte ---------------- */
  if (card.state !== "ok") {
    return (
      <main className="bg-cosmos relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-16">
        <StarField stars={50} particles={10} seed={3} />
        <div className="panel anim-scale-in relative max-w-lg p-8 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-night-950/80 p-1 gold-ring shadow-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc}
              alt="VINO-ESVI"
              width={80}
              height={80}
              loading="eager"
              decoding="async"
              onError={() => setLogoSrc(OFFICIAL_LOGO_DATA_URL)}
              className="h-full w-full rounded-full object-contain aspect-square"
            />
          </div>
          <h1 className="serif text-3xl font-semibold text-cream">
            {card.state === "not_started" ? "Cette carte n'est pas encore ouverte" : "Ce lien a expiré"}
          </h1>
          <p className="mt-3 text-sm text-cream/65">
            {card.state === "not_started"
              ? `La campagne « ${card.campaign.name} » démarre le ${new Date(card.campaign.startDate ?? Date.now()).toLocaleDateString("fr-FR")}. Revenez à cette date pour découvrir votre vœu.`
              : `Les liens de la campagne « ${card.campaign.name} » ont expiré le ${new Date(
                  card.campaign.endDate ?? Date.now(),
                ).toLocaleDateString("fr-FR")}. Contactez ${card.campaign.senderName || "l'expéditeur"} pour recevoir un nouveau lien.`}
          </p>
          <p className="mt-6 text-xs uppercase tracking-[0.2em] text-gold-300/70">
            Ministère VINO-ESVI · Auteur : Guy Landry Toukpo-Berger
          </p>
        </div>
      </main>
    );
  }

  const firstName = card.recipient.firstName || "Bien-aimé(e)";

  return (
    <main className="bg-cosmos relative min-h-screen overflow-x-hidden">
      <StarField stars={90} particles={22} seed={11} intensity={1} />
      {card.media.audio ? (
        <audio
          ref={audioRef}
          src={card.media.audio}
          loop
          preload="auto"
          playsInline
          onCanPlay={() => {
            setAudioReady(true);
            setAudioFailed(false);
          }}
          onError={() => {
            setAudioFailed(true);
            setPlaying(false);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
      ) : null}

      {/* ---------------- Écran d'accueil ---------------- */}
      {mounted && phase === "intro" ? (
        <section className="relative z-10 flex min-h-[100svh] flex-col items-center justify-center px-6 py-16 text-center">
          <div className="anim-scale-in mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-night-950/85 p-1 gold-ring anim-glow shadow-2xl sm:h-28 sm:w-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc}
              alt="VINO-ESVI"
              width={112}
              height={112}
              loading="eager"
              decoding="async"
              onError={() => setLogoSrc(OFFICIAL_LOGO_DATA_URL)}
              className="h-full w-full rounded-full object-contain aspect-square"
            />
          </div>

          <p className="anim-fade mt-8 text-[0.7rem] uppercase tracking-[0.42em] text-gold-300/80" style={{ animationDelay: "0.5s" }}>
            Une attention personnelle pour
          </p>

          <h1 className="serif mt-4 text-5xl font-semibold leading-tight sm:text-7xl">
            <span className="gold-text">
              {firstName.split("").map((letter, index) => (
                <span
                  key={`${letter}-${index}`}
                  className="anim-rise inline-block"
                  style={{ animationDelay: `${0.9 + index * 0.09}s` }}
                >
                  {letter === " " ? "\u00A0" : letter}
                </span>
              ))}
            </span>
          </h1>

          <div className="anim-fade mt-8 flex items-center gap-3 text-gold-200/80" style={{ animationDelay: "2s" }}>
            <span className="h-px w-14 bg-gradient-to-r from-transparent to-gold-400/60" />
            <Icon name="star" className="h-4 w-4" />
            <span className="h-px w-14 bg-gradient-to-l from-transparent to-gold-400/60" />
          </div>

          <p className="anim-fade mt-4 max-w-md text-sm text-cream/70" style={{ animationDelay: "2.3s" }}>
            {card.campaign.senderName ? `De la part de ${card.campaign.senderName}` : "Un message de vœux vous attend"}
            {card.media.audio && !audioFailed ? " · avec une ambiance musicale" : ""}.
          </p>

          <div className="anim-rise mt-10 flex flex-col items-center gap-3" style={{ animationDelay: "2.6s" }}>
            <button type="button" className="btn btn-gold anim-glow px-8 py-3 text-base" onClick={openCard}>
              <Icon name="sparkles" className="h-5 w-5" />
              Ouvrir ma carte
            </button>
            {card.media.audio && !audioFailed ? (
              <p className="text-xs text-cream/50">Le son démarrera automatiquement · vous pouvez le couper à tout moment</p>
            ) : (
              <p className="text-xs text-cream/50">Fonctionne aussi sans son et avec une connexion lente</p>
            )}
          </div>
        </section>
      ) : null}

      {/* ---------------- Fiche de message ---------------- */}
      {!mounted || phase === "story" ? (
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col gap-10 px-5 pb-32 pt-10 sm:gap-14 sm:px-8">
          <header
            className={`text-center transition-all duration-1000 ${
              revealed(1) ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
            }`}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-night-950/80 p-0.5 gold-ring shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc}
                alt="VINO-ESVI"
                width={64}
                height={64}
                loading="eager"
                decoding="async"
                onError={() => setLogoSrc(OFFICIAL_LOGO_DATA_URL)}
                className="h-full w-full rounded-full object-contain aspect-square"
              />
            </div>
            <p className="mt-5 text-[0.68rem] uppercase tracking-[0.4em] text-gold-300/75">
              {card.campaign.name} · {card.campaign.year}
            </p>
            <h1 className="serif mt-3 text-4xl font-semibold text-cream sm:text-6xl">
              Mon Vœu <span className="gold-text">pour Toi</span>
            </h1>
            <p className="serif mt-2 text-2xl italic text-gold-200/90 sm:text-3xl">{firstName}</p>
            <div className="mt-5 flex justify-center">
              <button type="button" className="btn btn-ghost btn-sm" onClick={skipAnimation}>
                <Icon name="chevronDown" className="h-4 w-4" />
                Tout afficher immédiatement
              </button>
            </div>
          </header>

          {/* Photographie / vidéo */}
          {(showPhoto || showVideo) && (
            <section
              className={`transition-all duration-1000 ${
                revealed(2) ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
              }`}
            >
              {showPhoto ? (
                <figure className="relative overflow-hidden rounded-3xl border border-gold-400/25 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.9)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoSrc}
                    alt="Illustration de vos vœux"
                    className="h-auto w-full object-cover"
                    loading="eager"
                    decoding="async"
                    onError={() => {
                      if (photoSrc !== "/demo/carte-etoiles.jpg") {
                        setPhotoSrc("/demo/carte-etoiles.jpg");
                      } else {
                        setPhotoHidden(true);
                      }
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night-950/70 via-transparent to-transparent" />
                  <div className="sheen pointer-events-none absolute inset-0 opacity-40" />
                  {card.media.photoTitle ? (
                    <figcaption className="absolute bottom-3 left-4 right-4 text-xs text-cream/80">
                      {card.media.photoTitle}
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}

              {showVideo ? (
                <div className="mt-6 overflow-hidden rounded-3xl border border-gold-400/25 bg-night-950">
                  {videoOk ? (
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={card.media.photo ?? undefined}
                      className="w-full"
                      src={card.media.video ?? undefined}
                      onError={() => setVideoOk(false)}
                    />
                  ) : (
                    <div className="flex items-center gap-3 px-5 py-6 text-sm text-cream/60">
                      <Icon name="video" className="h-5 w-5 text-gold-300" />
                      La vidéo n'a pas pu être chargée (connexion lente). La carte reste entièrement lisible.
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          )}

          {/* Message de vœux */}
          <section
            ref={messageRef}
            className={`transition-all duration-1000 ${
              revealed(3) ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            }`}
          >
            <div className="panel relative overflow-hidden p-6 sm:p-9">
              <span className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold-400/10 blur-3xl" />
              <h2 className="serif text-2xl font-semibold text-gold-200">Le message du cœur</h2>
              <div className="mt-4 space-y-4">
                {card.recipient.personalMessage?.trim() ? (
                  <p className="serif border-l-2 border-gold-400/50 pl-4 text-xl italic leading-relaxed text-gold-100">
                    {card.recipient.personalMessage.trim()}
                  </p>
                ) : null}
                {paragraphs
                  .filter((text) => text !== card.recipient.personalMessage?.trim())
                  .map((text, index) => (
                    <p
                      key={index}
                      className={`text-[1.02rem] leading-[1.85] text-cream/88 ${index === 0 ? "drop-cap" : ""}`}
                    >
                      {text}
                    </p>
                  ))}
              </div>
              <p className="mt-6 text-xs text-cream/40">
                {paragraphs.join(" ").split(/\s+/).filter(Boolean).length} mots · message personnel de{" "}
                {card.campaign.senderName || "l'expéditeur"}
              </p>
            </div>
          </section>

          {/* Parole biblique */}
          {card.verse ? (
            <section
              className={`transition-all duration-1000 ${
                revealed(4) ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
              }`}
            >
              <div className="relative overflow-hidden rounded-3xl border border-gold-400/30 bg-gradient-to-b from-night-800/90 to-night-950/95 p-7 text-center shadow-[0_40px_100px_-50px_rgba(238,195,100,0.6)] sm:p-10">
                <div className="pointer-events-none absolute inset-0 opacity-60">
                  <StarField stars={26} particles={6} seed={21} intensity={0.8} />
                </div>
                <div className="relative">
                  <Icon name="book" className="mx-auto h-7 w-7 text-gold-300" />
                  <p className="mt-4 text-[0.66rem] uppercase tracking-[0.34em] text-gold-300/80">
                    Parole biblique · {themeLabel(card.verse.theme)}
                  </p>
                  <blockquote className="serif mt-5 text-2xl font-medium leading-relaxed text-cream sm:text-[2rem]">
                    « {card.verse.text} »
                  </blockquote>
                  <p className="serif mt-6 text-xl font-semibold text-gold-300">{card.verse.reference}</p>
                  <p className="mt-2 text-[0.7rem] uppercase tracking-[0.18em] text-cream/45">
                    {card.verse.translation}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {/* Signature */}
          <section
            className={`transition-all duration-1000 ${
              revealed(5) ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            }`}
          >
            <div className="panel p-7 text-center sm:p-9">
              <p className="text-[0.66rem] uppercase tracking-[0.32em] text-cream/45">Avec toute mon affection</p>
              <p className="serif mt-4 text-3xl font-semibold text-gold-200 sm:text-4xl">
                {card.campaign.senderName || "VINO-ESVI"}
              </p>
              {card.campaign.signature ? (
                <p className="serif mt-2 text-lg italic text-cream/70">{card.campaign.signature}</p>
              ) : null}
              <div className="mx-auto mt-6 h-px w-40 bg-gradient-to-r from-transparent via-gold-400/60 to-transparent" />
              <p className="mt-5 text-sm text-cream/60">
                Vœux {card.campaign.year} · Ministère Vie Nouvelle Espérance Vivante
              </p>
            </div>
          </section>

          <footer className="pb-8 text-center text-xs text-cream/45 space-y-2">
            <div className="mx-auto my-4 h-px w-24 bg-gradient-to-r from-transparent via-gold-400/40 to-transparent" />
            <p className="serif text-sm font-medium text-gold-200">
              Carte de vœux personnelle · {firstName}
            </p>
            <p className="text-[0.7rem] text-cream/40">
              {card.campaign.name} · Ministère Vie Nouvelle Espérance Vivante (VINO-ESVI)
              <br />
              Auteur et concepteur : Guy Landry Toukpo-Berger
            </p>
          </footer>
        </div>
      ) : null}

      {/* ---------------- Barre audio flottante ---------------- */}
      {card.media.audio ? (
        <div className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3 sm:px-6 sm:pb-5">
          <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-gold-400/25 bg-night-950/92 px-3 py-2.5 shadow-2xl backdrop-blur-md sm:px-4">
            <button
              type="button"
              onClick={toggleAudio}
              className="btn btn-gold h-11 w-11 shrink-0 rounded-full !p-0"
              aria-label={playing ? "Mettre la musique en pause" : "Écouter mon message"}
            >
              <Icon name={playing ? "pause" : "play"} className="h-5 w-5" strokeWidth={2} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-cream">
                {phase === "intro" ? "Écouter mon message" : playing ? "Ambiance musicale en cours" : "Musique en pause"}
              </p>
              <p className="truncate text-xs text-cream/50">
                {playing
                  ? "Musique en cours · Touchez pour mettre en pause"
                  : audioFailed
                    ? "Appuyez sur ▶ pour démarrer la musique"
                    : "Appuyez sur ▶ pour écouter la musique"}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              className="btn btn-ghost h-10 w-10 shrink-0 rounded-full !p-0"
              aria-label={muted ? "Rétablir le son" : "Couper le son"}
            >
              <Icon name={muted ? "volumeOff" : "volume"} className="h-5 w-5" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              aria-label="Volume"
              onChange={(event) => {
                const next = Number(event.target.value);
                setVolume(next);
                if (audioRef.current) {
                  audioRef.current.volume = next;
                  audioRef.current.muted = next === 0;
                }
                WebAudioAmbience.setVolume(next);
                setMuted(next === 0);
              }}
              className="hidden h-1 w-24 shrink-0 cursor-pointer accent-gold-400 sm:block"
            />
          </div>
        </div>
      ) : null}
    </main>
  );
}


