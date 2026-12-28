"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/** A link that gets its page ready when you point at it, touch it or tab to it, not as soon as it is on screen. */
export function SoonLink(props: ComponentProps<typeof Link>) {
  const [near, setNear] = useState(false);
  const soon = () => setNear(true);
  return <Link {...props} prefetch={near ? null : false} onPointerEnter={soon} onTouchStart={soon} onFocus={soon} />;
}
