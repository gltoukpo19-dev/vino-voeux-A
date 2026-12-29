"use client";

import { useEffect } from "react";

/**
 * Enregistrement du service worker (PWA installable).
 * Stratégie volontairement prudente : les données dynamiques (API, cartes des
 * destinataires) ne sont jamais mises en cache — seul le shell applicatif l'est.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        /* mode dégradé : l'application reste 100 % utilisable sans SW */
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
