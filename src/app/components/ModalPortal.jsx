'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Every overlay (modals, confirmations, sheets) renders through this, into document.body.
 *
 * Why: `position: fixed` is relative to the nearest ancestor with a transform/filter/backdrop-filter,
 * not the viewport. Feed and profile cards animate in with a transform (`card-fade-up`), so a modal
 * opened from inside a card covered only that card and was cut off. Portaled to <body>, the overlay
 * always covers the whole viewport.
 *
 * Also, for all of them:
 * - page scroll is locked while any overlay is open (nested overlays are counted);
 * - Escape calls `onClose` — only on the topmost overlay;
 * - focus moves inside on open (unless something inside already has it, e.g. an autoFocus input),
 *   Tab / Shift+Tab stay inside, and focus returns to where it was on close.
 *
 * The child is the existing full-screen backdrop element (fixed inset-0 …), which keeps handling
 * backdrop clicks itself.
 */

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open overlays, oldest first: only the last one reacts to Escape / Tab. */
const stack = [];
let savedOverflow = '';

export default function ModalPortal({ onClose, label, children }) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const node = ref.current;
    const token = {};
    if (stack.length === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    stack.push(token);
    const previouslyFocused = document.activeElement;

    if (node && !node.contains(document.activeElement)) {
      const first = node.querySelector(FOCUSABLE);
      (first ?? node).focus({ preventScroll: true });
    }

    function onKeyDown(e) {
      if (stack[stack.length - 1] !== token) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !node) return;
      const items = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) { e.preventDefault(); node.focus({ preventScroll: true }); return; }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const inside = node.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === firstItem || !inside)) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && (document.activeElement === lastItem || !inside)) {
        e.preventDefault();
        firstItem.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const i = stack.indexOf(token);
      if (i !== -1) stack.splice(i, 1);
      if (stack.length === 0) document.body.style.overflow = savedOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  // These overlays only open after a user action, so they never render on the server.
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className="outline-none">
      {children}
    </div>,
    document.body
  );
}
