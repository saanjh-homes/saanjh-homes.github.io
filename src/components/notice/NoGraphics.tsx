"use client";
import { useEffect, useRef, useState } from "react";
import { graphics } from "@/lib/canDraw";
import { afterFirstPicture } from "@/lib/firstPicture";
import { usePath } from "@/lib/path";
import { lockScroll } from "@/lib/scroll";
import { Notice, SECOND } from "./Notice";

/** pages to read and to write to us: nothing there needs a graphics card */
const PLAIN = ["/contact", "/terms", "/privacy"];
/** the visitor has chosen the pictures: do not ask again in this visit */
const KEY = "saanjh-pictures";
const chosen = () => {
  try {
    return sessionStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
};

/** where the switch is in this browser */
function way(): { how: string; steps: string[] } {
  const ua = navigator.userAgent;
  const last = "and open this page again.";
  if (/android|iphone|ipad|mobile/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1))
    return { how: "What helps most of the time", steps: ["Install the newest version of your browser.", "Close other apps and restart the phone or tablet.", "Open this page again."] };
  if (/firefox/i.test(ua)) return { how: "Turn it on in Firefox", steps: ["Open the menu and choose Settings.", "Under General, go to Performance and tick “Use recommended performance settings”.", `Close Firefox completely ${last}`] };
  if (/edg\//i.test(ua)) return { how: "Turn it on in Edge", steps: ["Open the menu and choose Settings.", "Choose System and performance, and turn on “Use graphics acceleration when available”.", `Press Restart ${last}`] };
  if (/chrome|chromium/i.test(ua)) return { how: "Turn it on in Chrome", steps: ["Open the menu and choose Settings.", "Choose System, and turn on “Use graphics acceleration when available”.", `Press Relaunch ${last}`] };
  return { how: "What helps most of the time", steps: ["Install the newest version of your browser and of your system.", "Restart the computer.", "Open this page again."] };
}

/**
 * For visitors without a graphics card, or with a browser that may not use it: a clear message in place of a slow 3D page (Jay, 31 December 2026).
 * The 3D never starts for them (lib/canDraw.ts). Who wants to go on gets the finished pictures.
 */
export function NoGraphics() {
  const path = usePath();
  const box = useRef<HTMLDialogElement>(null);
  const [help, setHelp] = useState<ReturnType<typeof way> | null>(null);
  useEffect(() => {
    if (PLAIN.includes(path) || chosen()) return;
    return afterFirstPicture(() => {
      if (["slow", "none"].includes(graphics())) setHelp(way());
    });
  }, [path]);
  useEffect(() => {
    const el = box.current;
    if (!help || !el) return;
    el.showModal();
    // the browser would go to the first button, and a low screen would open below the title
    el.focus({ preventScroll: true });
    el.scrollTop = 0;
    lockScroll(true, "graphics");
    return () => {
      el.close();
      lockScroll(false, "graphics");
    };
  }, [help]);
  if (!help) return null;
  const goOn = () => {
    try {
      sessionStorage.setItem(KEY, "yes");
    } catch {
      // a private window may refuse: then the message comes once more on the next page
    }
    setHelp(null);
  };
  return (
    <dialog
      ref={box}
      tabIndex={-1}
      aria-labelledby="needs-graphics"
      data-nosnippet=""
      data-lenis-prevent
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        goOn();
      }}
      className="notice m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-deep p-0 text-stone outline-none"
    >
      <Notice
        id="needs-graphics"
        title="Your browser is not using a graphics card"
        lead="Saanjh is a 3D website. Without a graphics card it would be slow and jerky, so we have stopped the 3D here."
        how={help.how}
        steps={help.steps}
        small="Is it already on? Then this device has no graphics card that the browser can use. Please open the site on another computer or phone."
      >
        <button type="button" className="cta" onClick={() => window.location.reload()}>Check again</button>
        <button type="button" className={SECOND} onClick={goOn}>Continue with pictures</button>
      </Notice>
    </dialog>
  );
}
