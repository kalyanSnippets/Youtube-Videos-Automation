"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * The home hero's figure: six video tapes stacked by hand, drawn with the Hairline engine
 * (public/hairline/kernel.js, MIT, by Lucas Marques) and the "tapes" figure (public/hairline/tapes.js).
 * The tape under the pointer slides out; each tape stands for one of the six latest videos, so the
 * caption under the stage names that video and links to its page.
 */

interface Figure {
  name: string;
  means: string;
  range: [number, number, number];
  mount: (host: { stage: HTMLElement; svg: SVGSVGElement; read: { textContent: string | null } }, value: number) => { set: (v: number) => void; destroy: () => void };
}
type HLWindow = Window & {
  HL?: { inject: (root: Document) => void; mk: (tag: string, attrs: Record<string, string>, parent: Element) => SVGSVGElement };
  hairline?: (figure: Figure) => void;
  __hlFigure?: Figure;
};

export interface TapeVideo {
  href: string;
  title: string;
}

function loadScript(src: string, module = false): Promise<void> {
  return new Promise((resolve, reject) => {
    const found = document.querySelector<HTMLScriptElement>(`script[data-hl="${src}"]`);
    if (found) {
      if (found.dataset.ready) resolve();
      else found.addEventListener("load", () => resolve(), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.dataset.hl = src;
    if (module) s.type = "module";
    s.addEventListener("load", () => {
      s.dataset.ready = "1";
      resolve();
    }, { once: true });
    s.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
    document.head.appendChild(s);
  });
}

/** Loads the engine and the figure once per visit; later mounts reuse the figure already defined. */
async function getFigure(): Promise<Figure> {
  const w = window as HLWindow;
  if (w.__hlFigure) return w.__hlFigure;
  const ready = new Promise<Figure>((resolve) => {
    w.hairline = (figure) => {
      w.__hlFigure = figure;
      resolve(figure);
    };
  });
  await loadScript("/hairline/kernel.js");
  await loadScript("/hairline/tapes.js", true);
  return ready;
}

export function TapeStack({ videos }: { videos: TapeVideo[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tape, setTape] = useState<number | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let handle: { destroy: () => void } | null = null;
    let cancelled = false;
    getFigure()
      .then((figure) => {
        const w = window as HLWindow;
        if (cancelled || !w.HL) return;
        w.HL.inject(document);
        stage.replaceChildren();
        stage.setAttribute("data-hairline", figure.name);
        const svg = w.HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
        let text: string | null = null;
        const read = {
          get textContent() {
            return text;
          },
          set textContent(value: string | null) {
            text = value == null ? "" : String(value);
            const n = /(\d+)/.exec(text)?.[1];
            setTape(n ? Number(n) : null);
          },
        };
        handle = figure.mount({ stage, svg, read }, figure.range[1]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, []);

  // Tape 06 is on top: the newest video. Tape 01 at the bottom is the sixth newest.
  const video = tape ? videos[6 - tape] : undefined;
  const fallback = videos[0];

  return (
    <div className="relative">
      <div ref={stageRef} className="bl-hairline" role="img" aria-label="Six video tapes stacked by hand. Point at one and it slides out." />
      <div className="relative flex min-h-[3.25rem] items-end justify-between gap-4 px-5 pb-5 sm:px-7 sm:pb-6">
        {video ? (
          <p className="min-w-0">
            <span className="bl-label block">Video {7 - (tape ?? 0)} of the latest six</span>
            <Link href={video.href} className="bl-link line-clamp-1">
              {video.title}
            </Link>
          </p>
        ) : fallback ? (
          <p className="min-w-0">
            <span className="bl-label block">Newest video</span>
            <Link href={fallback.href} className="bl-link line-clamp-1">
              {fallback.title}
            </Link>
          </p>
        ) : (
          <span />
        )}
        <span className="bl-label hidden shrink-0 sm:block" aria-hidden>
          Point at a tape
        </span>
      </div>
    </div>
  );
}
