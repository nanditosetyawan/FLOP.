import { useEffect, useRef, useState } from 'react';

const LOCAL_FLUID_WEBP = '/assets/BGVideo.CNRjGZn_.webp';
const CDN_FLUID_WEBP = 'https://www.punkwebdesign.com/_astro/BGVideo.CNRjGZn_.webp';

export function HeroSmokeCanvas() {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const freezeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [src, setSrc] = useState(LOCAL_FLUID_WEBP);
  const [loadFailed, setLoadFailed] = useState(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Respect OS prefers-reduced-motion by freezing initial decoded frame on 2D canvas cleanly
  useEffect(() => {
    if (!prefersReducedMotion) return;
    const img = imgRef.current;
    const canvas = freezeCanvasRef.current;
    if (!img || !canvas) return;

    const capture = () => {
      if (!img.naturalWidth) return;
      try {
        const rect = canvas.getBoundingClientRect();
        const cw = Math.max(320, Math.floor(rect.width));
        const ch = Math.max(200, Math.floor(rect.height));
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (cw - dw) * 0.5, (ch - dh) * 0.5, dw, dh);
      } catch {
        // Safe fallback if remote source restricts drawImage
      }
    };

    if (img.complete) capture();
    else img.addEventListener('load', capture, { once: true });
  }, [prefersReducedMotion, src]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      style={{ backgroundColor: 'var(--brand-canvas)' }}
    >
      {/* Pure raw hardware-decoded animated WebP (no CSS filter / blend-mode on bitmap -> 0 stutter!) */}
      {!loadFailed && (
        <img
          ref={imgRef}
          src={src}
          alt=""
          decoding="sync"
          fetchPriority="high"
          onError={() => {
            if (src !== CDN_FLUID_WEBP) {
              setSrc(CDN_FLUID_WEBP);
            } else {
              setLoadFailed(true);
            }
          }}
          className="h-full w-full object-cover object-center"
          style={{
            display: prefersReducedMotion ? 'none' : 'block',
            transform: 'translateZ(0)',
          }}
        />
      )}

      {prefersReducedMotion && (
        <canvas ref={freezeCanvasRef} className="h-full w-full block" />
      )}

      {/* Static #0E232F petrol color-grading veil & readability overlay (0% per-frame cost!) */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: 'rgba(14, 35, 47, 0.32)',
          backgroundImage:
            'linear-gradient(68deg, #0E232F 20%, rgba(14, 35, 47, 0.62) 40%, rgba(14, 35, 47, 0.14) 66%, rgba(14, 35, 47, 0.44) 100%), radial-gradient(ellipse at 65% 42%, rgba(14, 35, 47, 0.0) 40%, rgba(14, 35, 47, 0.68) 100%)',
        }}
      />
    </div>
  );
}
