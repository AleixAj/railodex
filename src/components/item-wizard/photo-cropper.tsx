"use client";

// Frame a photo before adding it. Every photo in the app is shown 4:3 and filling its box,
// so without this a long locomotive lost its ends and you only found out after saving.
// Here you see exactly that 4:3 box: drag to move, zoom in or out. Zooming out past the
// edges shows the whole photo, with a blurred copy of it filling the gaps.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Expand, Minus, Plus, Shrink } from "lucide-react";
import { btn } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

const RATIO = 3 / 4; // height / width, the same 4:3 as every photo box
const OUT_W = 1600; // what compress.ts keeps at most, so cropping loses nothing
const MAX_ZOOM = 4;
const BLUR = 24; // px at the on-screen frame size; scaled up for the saved photo

type View = { zoom: number; cx: number; cy: number }; // zoom 1 = fills the frame; cx/cy = image centre offset

export function PhotoCropper({
  file,
  position,
  onDone,
  onSkip,
}: {
  file: File | null;
  /** "Foto 2 de 3" when several are added at once. */
  position?: { n: number; total: number };
  onDone: (cropped: File) => void;
  onSkip: () => void;
}) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [width, setWidth] = useState(0);
  const [view, setView] = useState<View>({ zoom: 1, cx: 0, cy: 0 });
  const [saving, setSaving] = useState(false);

  // Load the photo and open; close when there's nothing left to frame.
  useEffect(() => {
    if (!file) {
      dialog.current?.close();
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setImg(image);
      setView({ zoom: 1, cx: 0, cy: 0 });
    };
    image.src = url;
    if (!dialog.current?.open) dialog.current?.showModal();
    return () => {
      URL.revokeObjectURL(url);
      setImg(null);
    };
  }, [file]);

  // The frame's own size in CSS px (the page may be zoomed by the text-size setting).
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = width * RATIO;
  const iw = img?.naturalWidth ?? 1;
  const ih = img?.naturalHeight ?? 1;
  const cover = Math.max(width / iw, height / ih);
  // The whole photo fits at this zoom (1 until the photo and the frame size are known).
  const minZoom = width && img ? Math.min(width / iw, height / ih) / cover : 1;
  const clamp = (v: View): View => {
    if (!width || !img) return v;
    const zoom = Math.min(MAX_ZOOM, Math.max(minZoom, v.zoom));
    const dw = iw * cover * zoom;
    const dh = ih * cover * zoom;
    const mx = Math.abs(dw - width) / 2;
    const my = Math.abs(dh - height) / 2;
    return { zoom, cx: Math.max(-mx, Math.min(mx, v.cx)), cy: Math.max(-my, Math.min(my, v.cy)) };
  };
  const zoomTo = (zoom: number) =>
    setView((v) => {
      const z = Math.min(MAX_ZOOM, Math.max(minZoom, zoom));
      // Zoom around the middle of the frame: the offset grows or shrinks with the image.
      return clamp({ zoom: z, cx: (v.cx * z) / v.zoom, cy: (v.cy * z) / v.zoom });
    });

  const dw = iw * cover * view.zoom;
  const dh = ih * cover * view.zoom;
  const left = width / 2 + view.cx - dw / 2;
  const top = height / 2 + view.cy - dh / 2;

  // Dragging with a finger or the mouse; two fingers pinch to zoom.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);
  const screenScale = () => (frame.current ? frame.current.getBoundingClientRect().width / width || 1 : 1);
  const onPointerDown = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch.current = 0;
  };
  const onPointerMove = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = screenScale();
    if (pointers.current.size === 1) {
      setView((v) => clamp({ ...v, cx: v.cx + (e.clientX - prev.x) / s, cy: v.cy + (e.clientY - prev.y) / s }));
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current) zoomTo(view.zoom * (dist / pinch.current));
      pinch.current = dist;
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    pinch.current = 0;
  };

  // Mouse wheel / trackpad zoom. Needs a non-passive listener to stop the page scrolling.
  const zoomRef = useRef(zoomTo);
  useEffect(() => {
    zoomRef.current = zoomTo;
  });
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  });
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(viewRef.current.zoom * Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 40 : 10;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      const [x, y] = moves[e.key];
      setView((v) => clamp({ ...v, cx: v.cx + x, cy: v.cy + y }));
    } else if (e.key === "+" || e.key === "=") zoomTo(view.zoom * 1.1);
    else if (e.key === "-") zoomTo(view.zoom / 1.1);
  };

  const accept = async () => {
    if (!img || !file || !width) return;
    setSaving(true);
    try {
      const f = OUT_W / width;
      const canvas = document.createElement("canvas");
      canvas.width = OUT_W;
      canvas.height = Math.round(OUT_W * RATIO);
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      if (dw < width - 0.5 || dh < height - 0.5) {
        // Same blurred fill as on screen, for the parts the photo doesn't reach.
        const bw = iw * cover * f * 1.1;
        const bh = ih * cover * f * 1.1;
        ctx.filter = `blur(${BLUR * f}px)`;
        ctx.drawImage(img, (canvas.width - bw) / 2, (canvas.height - bh) / 2, bw, bh);
        ctx.filter = "none";
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, left * f, top * f, dw * f, dh * f);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
      if (!blob) throw new Error("crop failed");
      onDone(new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
    } catch {
      // If the browser can't draw it, keep the photo as it was rather than lose it.
      onDone(file);
    } finally {
      setSaving(false);
    }
  };

  const atMin = view.zoom <= minZoom + 0.001;
  const percent = Math.round(view.zoom * 100);

  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        onSkip();
      }}
      aria-labelledby="crop-title"
      className="m-auto max-h-[95dvh] w-[min(680px,calc(100%-24px))] overflow-y-auto rounded-xl border border-ln2 bg-s1 p-5 text-fg backdrop:bg-black/70 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="crop-title" className="font-display text-2xl font-bold">
          {t("Encuadra la foto")}
        </h2>
        {position && position.total > 1 && (
          <span className="font-mono text-[15px] text-fg3">
            {t("Foto {n} de {total}", { n: position.n, total: position.total })}
          </span>
        )}
      </div>
      <p className="mt-1 text-fg2">
        {t("Arrastra para moverla y acerca o aleja para elegir qué se ve. Así se verá en la ficha.")}
      </p>

      <div
        ref={frame}
        tabIndex={0}
        role="group"
        aria-label={t("Encuadre de la foto. Usa las flechas para moverla y + o − para acercarla o alejarla.")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="relative mt-4 aspect-[4/3] w-full cursor-grab touch-none overflow-hidden rounded-lg border border-ln2 bg-s3 select-none active:cursor-grabbing"
      >
        {img && (
          <>
            {dw < width - 0.5 || dh < height - 0.5 ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file */}
                <img
                  src={img.src}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute max-w-none"
                  style={{
                    width: iw * cover * 1.1,
                    height: ih * cover * 1.1,
                    left: (width - iw * cover * 1.1) / 2,
                    top: (height - ih * cover * 1.1) / 2,
                    filter: `blur(${BLUR}px)`,
                  }}
                />
                <div className="pointer-events-none absolute inset-0 bg-black/25" />
              </>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file */}
            <img
              src={img.src}
              alt={t("Foto que vas a añadir")}
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{ width: dw, height: dh, left, top }}
            />
            {/* Rule-of-thirds guides, faint, to help centre the model. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,transparent_calc(33.33%-0.5px),rgba(255,255,255,0.22)_calc(33.33%-0.5px),rgba(255,255,255,0.22)_calc(33.33%+0.5px),transparent_calc(33.33%+0.5px),transparent_calc(66.66%-0.5px),rgba(255,255,255,0.22)_calc(66.66%-0.5px),rgba(255,255,255,0.22)_calc(66.66%+0.5px),transparent_calc(66.66%+0.5px)),linear-gradient(to_bottom,transparent_calc(33.33%-0.5px),rgba(255,255,255,0.22)_calc(33.33%-0.5px),rgba(255,255,255,0.22)_calc(33.33%+0.5px),transparent_calc(33.33%+0.5px),transparent_calc(66.66%-0.5px),rgba(255,255,255,0.22)_calc(66.66%-0.5px),rgba(255,255,255,0.22)_calc(66.66%+0.5px),transparent_calc(66.66%+0.5px))]"
            />
          </>
        )}
        {!img && <div className="shimmer absolute inset-0" />}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => zoomTo(view.zoom / 1.2)}
          disabled={atMin}
          aria-label={t("Alejar")}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-lg border border-ln2 text-fg2 hover:border-fg3 hover:text-fg disabled:opacity-40"
        >
          <Minus className="h-5 w-5" />
        </button>
        <input
          type="range"
          min={minZoom}
          max={MAX_ZOOM}
          step={0.01}
          value={view.zoom}
          onChange={(e) => zoomTo(Number(e.target.value))}
          aria-label={t("Zoom")}
          aria-valuetext={`${percent} %`}
          className="h-11 min-w-0 flex-1 accent-[var(--amb)]"
        />
        <button
          type="button"
          onClick={() => zoomTo(view.zoom * 1.2)}
          disabled={view.zoom >= MAX_ZOOM}
          aria-label={t("Acercar")}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-lg border border-ln2 text-fg2 hover:border-fg3 hover:text-fg disabled:opacity-40"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => setView({ zoom: minZoom, cx: 0, cy: 0 })} className={`${btn.ghost} h-10`}>
          <Shrink className="h-4 w-4" /> {t("Foto entera")}
        </button>
        <button type="button" onClick={() => setView({ zoom: 1, cx: 0, cy: 0 })} className={`${btn.ghost} h-10`}>
          <Expand className="h-4 w-4" /> {t("Llenar el marco")}
        </button>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-ln pt-4">
        <button type="button" onClick={onSkip} className={btn.secondary}>
          {t("No añadir esta foto")}
        </button>
        <button type="button" onClick={accept} disabled={!img || saving} className={btn.primary}>
          {saving ? t("Preparando…") : t("Usar foto")}
        </button>
      </div>
    </dialog>
  );
}
