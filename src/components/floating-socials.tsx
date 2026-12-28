"use client";

import { useRef, useState } from "react";

const socials = [
  { name: "Instagram", className: "float-instagram", path: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></> },
  { name: "Facebook", className: "float-facebook", path: <path d="M14 21v-8h3l.5-4H14V7c0-1.2.4-2 2-2h2V1.4C17.1 1.2 16 1 14.5 1 11.3 1 9 2.9 9 6.4V9H6v4h3v8z"/> },
  { name: "YouTube", className: "float-youtube", path: <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.7V8.3l6.3 3.7-6.3 3.7Z"/> },
  { name: "TikTok", className: "float-tiktok", path: <path d="M19.6 7.1a6.1 6.1 0 0 1-3.8-1.3v8.1a6.2 6.2 0 1 1-5.3-6.1v3.3a2.9 2.9 0 1 0 2 2.8V1.5h3.3c.2 2.1 1.7 3.8 3.8 4.1v1.5Z"/> },
];

export function FloatingSocials() {
  // The rail starts tucked away and never auto-opens from scrolling or pointer activity.
  const [expanded, setExpanded] = useState(false);
  const [railTop, setRailTop] = useState(50);
  const drag = useRef<{ pointerId: number; startY: number; startTop: number; moved: boolean } | null>(null);

  function onHandlePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    drag.current = { pointerId: event.pointerId, startY: event.clientY, startTop: railTop, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onHandlePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const delta = event.clientY - current.startY;
    if (Math.abs(delta) > 5) current.moved = true;
    if (current.moved) {
      const next = Math.min(88, Math.max(12, current.startTop + (delta / window.innerHeight) * 100));
      setRailTop(next);
    }
  }

  function onHandlePointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.moved) setExpanded((value) => !value);
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function onHandlePointerCancel() {
    drag.current = null;
  }

  return (
    <>
      <aside
        className={`floating-social-rail ${expanded ? "is-expanded" : "is-collapsed"}`}
        aria-label="Church social media references"
        style={{ top: `${railTop}%` }}
      >
        <button
          className="floating-social-toggle"
          type="button"
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerCancel}
          aria-label={expanded ? "Hide social media tabs. Drag to reposition." : "Show social media tabs. Drag to reposition."}
          aria-expanded={expanded}
          title={expanded ? "Tap to hide · Drag to move" : "Tap to show · Drag to move"}
        >
          <span aria-hidden="true">{expanded ? "‹" : "›"}</span>
          <i aria-hidden="true" />
        </button>
        <div className="floating-social-items" aria-hidden={!expanded}>
          {socials.map((social) => (
            <div className={`floating-social ${social.className}`} key={social.name} role="img" aria-label={`${social.name}: official profile link coming soon`} title={`${social.name} · Coming soon`}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{social.path}</svg>
            </div>
          ))}
        </div>
      </aside>
      <div className="floating-whatsapp" role="img" aria-label="WhatsApp church contact coming soon" title="WhatsApp contact coming soon">
        <span className="whatsapp-tooltip">Need help? Chat with us</span>
        <span className="whatsapp-orbit" aria-hidden="true"/>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 3.2A12.3 12.3 0 0 0 5.4 21.7L4 28l6.5-1.7A12.4 12.4 0 1 0 16 3.2Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
          <path d="M11.1 9.8c-.4-.9-.8-.9-1.2-.9h-1c-.4 0-1 .2-1.5.8-.5.5-1.9 1.8-1.9 4.4s1.9 5.1 2.2 5.4c.3.4 3.7 5.9 9.1 8 4.5 1.8 5.4 1.4 6.4 1.3 1-.1 3.2-1.3 3.7-2.5.5-1.2.5-2.2.3-2.5-.1-.2-.5-.4-1-.7l-3.1-1.5c-.4-.2-.8-.3-1.1.3-.3.5-1.2 1.5-1.5 1.8-.3.3-.6.4-1.1.1-.5-.2-2.1-.8-4-2.5-1.5-1.3-2.5-3-2.8-3.5-.3-.5 0-.8.2-1 .2-.2.5-.6.8-.9.3-.3.4-.5.5-.8.2-.3.1-.6 0-.8-.1-.2-1-2.5-1.4-3.4Z" fill="currentColor" transform="translate(3 2) scale(.78)"/>
        </svg>
      </div>
    </>
  );
}
