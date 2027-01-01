"use client";

import { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useRef, useState } from "react";

type TurnstileApi = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
      appearance: "always" | "execute" | "interaction-only";
      size: "normal" | "flexible" | "compact";
      theme: "auto" | "light" | "dark";
      action?: string;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    // An ad blocker may give an empty script, which loads and brings nothing.
    script.onload = script.onerror = () => {
      // So the next try after a failure loads it afresh.
      loading = null;
      if (window.turnstile) return resolve(window.turnstile);
      script.remove();
      reject(new Error("Turnstile did not load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export type TurnstileHandle = {
  reset: () => void;
  /** Loads the check again after `onFail`. */
  retry: () => void;
};

/**
 * Where the widget draws when the page lives in a shadow root, as
 * `<daybreak-booking>` does: an element in the light DOM, slotted in, since
 * Cloudflare's widget expects to be in the document.
 */
export const TurnstileHostContext = createContext<HTMLElement | null>(null);

/**
 * Cloudflare's person check. It stays invisible unless Cloudflare wants an
 * answer, and hands the page a single-use token; the page resets it after
 * every booking attempt so a retry gets a fresh one.
 */
export const Turnstile = forwardRef<
  TurnstileHandle,
  {
    siteKey: string;
    onToken: (token: string | null) => void;
    /** The check couldn't load, as where a network blocks Cloudflare. */
    onFail: () => void;
  }
>(function Turnstile({ siteKey, onToken, onFail }, ref) {
  const own = useRef<HTMLDivElement>(null);
  const host = useContext(TurnstileHostContext);
  const container = { get current() { return host ?? own.current; } };
  // The slot's box stands in for /meet's div, which is hidden while empty.
  const [drawn, setDrawn] = useState(false);
  const widget = useRef<string | null>(null);
  const [tries, setTries] = useState(0);
  const tokenHandler = useRef(onToken);
  const failHandler = useRef(onFail);
  useEffect(() => {
    tokenHandler.current = onToken;
    failHandler.current = onFail;
  });

  useImperativeHandle(ref, () => ({
    reset: () => {
      tokenHandler.current(null);
      if (widget.current && window.turnstile) {
        window.turnstile.reset(widget.current);
      }
    },
    retry: () => setTries((n) => n + 1),
  }));

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((api) => {
        if (cancelled || !container.current) return;
        widget.current = api.render(container.current, {
          sitekey: siteKey,
          action: "booking",
          appearance: "interaction-only",
          size: "flexible",
          theme: "auto",
          callback: (token) => tokenHandler.current(token),
          "expired-callback": () => tokenHandler.current(null),
          "error-callback": () => tokenHandler.current(null),
        });
        setDrawn(true);
      })
      .catch(() => {
        if (cancelled) return;
        tokenHandler.current(null);
        failHandler.current();
      });
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) {
        window.turnstile.remove(widget.current);
      }
      widget.current = null;
    };
    // `container` reads `host` or the div; `host` is the dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey, host, tries]);

  return host ? (
    <div className={drawn ? "min-h-0" : "hidden"}>
      <slot name="turnstile" />
    </div>
  ) : (
    <div ref={own} className="min-h-0 empty:hidden" />
  );
});
