'use client';

import { useRef, useState } from 'react';
import { BANNER_DESKTOP_ASPECT, BANNER_FADE } from '@/lib/banner-style';
import Image from 'next/image';

/**
 * Drag-to-reposition banner preview (like the mobile app's banner picker).
 *
 * The value is the same one the API stores and every client draws with: `banner_position`, 0–100,
 * the vertical CSS `object-position` of an `object-fit: cover` image (0 = top edge, 100 = bottom).
 * Dragging moves the image under the frame: the pixels dragged are turned into that percentage using
 * the image's real size and the frame's size, so what you see here is what the profile shows.
 * Mouse, touch and pen (Pointer Events); arrow keys move it too (Shift = bigger steps).
 */
export default function BannerPositioner({ src, position, onChange, aspectRatio = BANNER_DESKTOP_ASPECT, sizes, children }) {
  const boxRef = useRef(null);
  const drag = useRef(null);
  const natural = useRef(null);
  const [dragging, setDragging] = useState(false);
  // False when the whole image already fits vertically (nothing to drag). Known once it loads.
  const [movable, setMovable] = useState(true);

  /** Hidden part of the image (px) that dragging can bring into view; 0 = nothing to move. */
  function overflow() {
    const box = boxRef.current;
    const size = natural.current;
    if (!box || !size) return 0;
    const { width, height } = box.getBoundingClientRect();
    const scale = Math.max(width / size.width, height / size.height);
    return Math.max(0, size.height * scale - height);
  }

  const clamp = (v) => Math.min(100, Math.max(0, Math.round(v)));

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const hidden = overflow();
    if (!hidden) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { startY: e.clientY, startPos: position, hidden };
    setDragging(true);
  }

  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    // Dragging the image DOWN shows more of its top → a smaller position.
    onChange(clamp(d.startPos - ((e.clientY - d.startY) / d.hidden) * 100));
  }

  function endDrag(e) {
    if (!drag.current) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    drag.current = null;
    setDragging(false);
  }

  function onKeyDown(e) {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowUp') { e.preventDefault(); onChange(clamp(position - step)); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); onChange(clamp(position + step)); }
    else if (e.key === 'Home') { e.preventDefault(); onChange(0); }
    else if (e.key === 'End') { e.preventDefault(); onChange(100); }
  }

  return (
    <div
      ref={boxRef}
      role="slider"
      tabIndex={0}
      aria-label="Posición del banner: arrastra la imagen arriba o abajo"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={position}
      aria-valuetext={`${position}% desde arriba`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
      className={`relative w-full rounded-xl overflow-hidden ring-1 ring-[#A855F7]/40 select-none outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] ${
        movable ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
      }`}
      // Vertical drags move the image, not the page (touch screens).
      style={{ aspectRatio, touchAction: 'none' }}
    >
      <Image
        src={src}
        alt="Vista previa del banner"
        fill
        sizes={sizes ?? '(max-width: 672px) 100vw, 672px'}
        className="object-cover pointer-events-none"
        draggable={false}
        style={{ objectPosition: `50% ${position}%` }}
        onLoad={(e) => {
          natural.current = { width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight };
          setMovable(overflow() > 0);
        }}
      />
      {/* Same fade as the profile, so the preview is what the profile shows. */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: BANNER_FADE }} />
      <span className="absolute bottom-2 left-3 text-white/70 text-[11px] font-mono pointer-events-none flex items-center gap-1.5">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="8 6 12 2 16 6" /><line x1="12" y1="2" x2="12" y2="22" /><polyline points="8 18 12 22 16 18" />
        </svg>
        {movable ? 'Arrastra para colocar la imagen' : 'Esta imagen ya se ve entera'}
      </span>
      {children}
    </div>
  );
}
