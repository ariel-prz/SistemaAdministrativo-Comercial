"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";

/**
 * Video corto en bucle, pensado para no pesar:
 * - Lo primero que se ve es la imagen fija (next/image, optimizada): es la que cuenta para LCP.
 * - El archivo de video no se pide hasta que el bloque está cerca de la pantalla.
 * - Se pausa al salir de pantalla y no arranca solo si el visitante pidió reducir movimiento.
 * - Siempre hay un botón para pausar (WCAG 2.2.2).
 */
export function ProductVideo({
  src,
  poster,
  label,
  priority = false,
  sizes,
  className,
}: {
  src: string;
  poster: string | null;
  label: string;
  priority?: boolean;
  sizes: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const el = box.current;
    if (!el) return () => mq.removeEventListener("change", sync);
    const io = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting);
        if (e.isIntersecting) setNear(true);
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v || !near) return;
    if (inView && !reduced && !userPaused) v.play().catch(() => setPlaying(false));
    else v.pause();
  }, [near, inView, reduced, userPaused]);

  function toggle() {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      setUserPaused(false);
      setNear(true);
      void v.play().catch(() => setPlaying(false));
    } else {
      setUserPaused(true);
      v.pause();
    }
  }

  return (
    <div ref={box} className={cn("relative overflow-hidden bg-rosa-50", className)}>
      {poster && <Image src={poster} alt="" fill priority={priority} sizes={sizes} className="object-cover" />}
      <video
        ref={video}
        src={near ? src : undefined}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={cn("absolute inset-0 size-full object-cover transition-opacity duration-500", playing ? "opacity-100" : "opacity-0")}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pausar video: ${label}` : `Reproducir video: ${label}`}
        className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-white/90 text-cafe-900 shadow-suave backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-rosa-500"
      >
        {playing ? (
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor">
            <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
          </svg>
        )}
      </button>
    </div>
  );
}
