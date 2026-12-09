'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import Script from 'next/script';

type OptionsTurnstile = {
  sitekey: string;
  theme?: 'auto' | 'light' | 'dark';
  size?: 'normal' | 'flexible' | 'compact';
  language?: string;
  callback?: (jeton: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: OptionsTurnstile) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
  }
}

// Clé publique de test Cloudflare (passe toujours) si aucune clé n'est configurée hors production
const SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
  (process.env.NODE_ENV !== 'production' ? '1x00000000000000000000AA' : '');

export type TurnstileHandle = { reset: () => void };

/** Widget anti-robot Cloudflare Turnstile : remonte le jeton à valider côté serveur. */
const Turnstile = forwardRef<TurnstileHandle, { onToken: (jeton: string) => void }>(function Turnstile({ onToken }, ref) {
  const conteneur = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const rappel = useRef(onToken);
  useEffect(() => {
    rappel.current = onToken;
  }, [onToken]);

  const afficher = useCallback(() => {
    if (!conteneur.current || !window.turnstile || widgetId.current || !SITE_KEY) return;
    widgetId.current = window.turnstile.render(conteneur.current, {
      sitekey: SITE_KEY,
      theme: 'auto',
      size: 'flexible',
      language: 'fr',
      callback: (jeton) => rappel.current(jeton),
      'expired-callback': () => rappel.current(''),
      'error-callback': () => rappel.current(''),
    });
  }, []);

  useImperativeHandle(ref, () => ({
    // Un jeton ne sert qu'une fois : on en redemande un après chaque envoi
    reset: () => {
      rappel.current('');
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    },
  }));

  useEffect(() => {
    afficher(); // script déjà chargé lors d'une navigation précédente
    return () => {
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [afficher]);

  if (!SITE_KEY) return null;

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={afficher} />
      <div ref={conteneur} className="min-h-[65px]" />
    </>
  );
});

export default Turnstile;
