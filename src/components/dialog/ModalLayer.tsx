import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAppSelector } from '../../store/hooks';

const layers: HTMLDivElement[] = [];
const focusable = 'button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

function controls(layer: HTMLElement) {
  return Array.from(layer.querySelectorAll<HTMLElement>(focusable))
    .filter((control) => control.tabIndex >= 0 && control.getClientRects().length > 0);
}

function focusLayer(layer: HTMLElement) {
  const available = controls(layer);
  (available.find((control) => control.hasAttribute('data-modal-focus')) ?? available[0] ?? layer).focus();
}

export function ModalLayer({ children, className }: { children: ReactNode; className: string }) {
  const locked = useAppSelector((state) => state.auth.locked);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layer = ref.current;
    if (locked || !layer) return;
    const previousFocus = document.activeElement;
    const previousLayer = layers.at(-1);
    if (previousLayer) previousLayer.inert = true;
    layers.push(layer);
    layer.inert = false;
    focusLayer(layer);

    const containFocus = (event: FocusEvent) => {
      if (layers.at(-1) === layer && !layer.contains(event.target as Node)) focusLayer(layer);
    };

    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || layers.at(-1) !== layer) return;
      const available = controls(layer);
      const index = available.indexOf(document.activeElement as HTMLElement);
      if (index >= 0 && (event.shiftKey ? index > 0 : index < available.length - 1)) return;
      event.preventDefault();
      (available[event.shiftKey ? available.length - 1 : 0] ?? layer).focus();
    };

    document.addEventListener('focusin', containFocus);
    document.addEventListener('keydown', handleTab, true);
    return () => {
      document.removeEventListener('focusin', containFocus);
      document.removeEventListener('keydown', handleTab, true);
      const wasTop = layers.at(-1) === layer;
      layers.splice(layers.indexOf(layer), 1);
      if (!wasTop) return;
      const next = layers.at(-1);
      if (next) next.inert = false;
      queueMicrotask(() => {
        if (layers.at(-1) !== next) return;
        if (previousFocus instanceof HTMLElement && previousFocus.isConnected &&
            (!next || next.contains(previousFocus))) {
          previousFocus.focus();
        }
        if (next && (document.activeElement === next || !next.contains(document.activeElement))) {
          focusLayer(next);
        }
      });
    };
  }, [locked]);

  return createPortal(
    <div ref={ref} tabIndex={-1} hidden={locked} className={`fixed inset-0 z-[90] outline-none ${className}`}>
      {children}
    </div>,
    document.body,
  );
}
