"use client";

import { useEffect } from "react";

/** /r/<slug>?print=1 (the PDF fallback): open the browser's "Save as PDF" dialog. */
export function PrintOnLoad() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return null;
}
