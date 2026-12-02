"use client";

import { usePathname } from "next/navigation";

const COPY_ALLOWED = "input, textarea, select, form, [contenteditable]:not([contenteditable='false']), [data-allow-copy], #add-to-cart";

export default function PublicContentGuard({ children }) {
  const pathname = usePathname();
  const exempt = /^\/(admin|auth|reset-password|cart|checkout)(\/|$)/.test(pathname || "");

  function preventCopy(event) {
    if (exempt) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (target?.closest(COPY_ALLOWED)) return;
    event.preventDefault();
  }

  return (
    <div
      className={exempt ? undefined : "public-content-guard"}
      onCopy={preventCopy}
      onCut={preventCopy}
      onContextMenu={preventCopy}
      onDragStart={preventCopy}
    >
      {children}
    </div>
  );
}
