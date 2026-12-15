"use client";

import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const Scene = dynamic(() => import("./HeroFigureCanvas"), { ssr: false });

const models = [
  { name: "Articulated Dragon", url: "/hero-figure.glb" },
  { name: "Alex Figurine", url: "/ip-minecraft__alex__real__sexy.glb" },
  { name: "Jiraya Sensai", url: "/jiraiya_free_fire_skin_original_rig.glb" },
  { name: "90's Cars", url: "/04dtwkw5.glb" },
];

const slideDuration = 8000;
const buttonClass = "grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-zinc-100 transition hover:border-yellow-500/60 hover:text-yellow-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(callback: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches;
const getServerReducedMotion = () => false;

export default function HeroModelCarousel({ enabled }: { enabled: boolean }) {
  const reducedMotion = useSyncExternalStore(subscribeToReducedMotion, getReducedMotion, getServerReducedMotion);
  const [slide, setSlide] = useState<{ index: number; status: "loading" | "ready" | "unavailable" }>({ index: 0, status: "loading" });
  const [playing, setPlaying] = useState<boolean>();
  const [hovering, setHovering] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [interactionEnded, setInteractionEnded] = useState(0);
  const model = models[slide.index];
  const autoplay = playing ?? !reducedMotion;

  function select(index: number) {
    setInteracting(false);
    setSlide((current) => current.index === index ? current : { index, status: "loading" });
  }

  const move = useCallback((offset: number) => {
    setInteracting(false);
    setSlide(({ index }) => ({ index: (index + offset + models.length) % models.length, status: "loading" }));
  }, []);

  const updateStatus = useCallback((status: "ready" | "unavailable") => {
    setSlide((current) => current.index === slide.index ? { ...current, status } : current);
  }, [slide.index]);

  useEffect(() => {
    if (!enabled || !autoplay || hovering || interacting || slide.status === "loading") return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) move(1);
    }, slideDuration);
    const resume = () => {
      if (!document.hidden) setInteractionEnded((count) => count + 1);
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [autoplay, enabled, hovering, interacting, interactionEnded, move, slide]);

  return (
    <section aria-label="3D model gallery" className="relative isolate overflow-hidden rounded-3xl border border-yellow-500/20 bg-zinc-950/80 shadow-2xl shadow-black/40">
      <div
        className="relative h-[230px] overflow-hidden bg-[radial-gradient(ellipse_at_50%_70%,rgba(234,179,8,0.16),transparent_62%),linear-gradient(135deg,#19191d,#0b0b0e)] sm:h-[270px]"
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovering(true); }}
        onPointerLeave={() => setHovering(false)}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[22%] bottom-[14%] h-7 rounded-[100%] bg-yellow-500/15 blur-xl" />
        {enabled && (
          <Scene
            modelUrl={model.url}
            modelName={model.name}
            spinning={autoplay && !interacting}
            onStatus={updateStatus}
            onInteractionStart={() => setInteracting(true)}
            onInteractionEnd={() => {
              setInteracting(false);
              setInteractionEnded((count) => count + 1);
            }}
          />
        )}
        {slide.status !== "ready" && (
          <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-zinc-300">
            {slide.status === "loading" ? "Loading 3D model…" : "This model is unavailable."}
          </p>
        )}
      </div>

      <div className="grid gap-3 border-t border-white/10 px-4 py-4 sm:px-5">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold leading-tight text-white sm:text-lg" aria-live={autoplay ? "off" : "polite"}>{model.name}</h2>
            <p className="mt-1 text-xs leading-snug text-zinc-400">Drag to rotate · Scroll or pinch to zoom</p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button type="button" className={buttonClass} aria-label="Previous 3D model" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
            <button type="button" className={buttonClass} aria-label={autoplay ? "Pause 3D slideshow" : "Play 3D slideshow"} onClick={() => setPlaying(!autoplay)}>
              {autoplay ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button type="button" className={buttonClass} aria-label="Next 3D model" onClick={() => move(1)}><ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="flex items-center justify-center gap-1" aria-label="Select a 3D model">
          {models.map(({ name, url }, index) => (
            <button
              key={url}
              type="button"
              aria-label={`Show ${name}`}
              aria-current={slide.index === index ? "true" : undefined}
              onClick={() => select(index)}
              className="group grid h-7 w-9 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
            >
              <span className={`h-1 rounded-full transition-all ${slide.index === index ? "w-6 bg-yellow-400" : "w-2 bg-zinc-600 group-hover:bg-zinc-400"}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
