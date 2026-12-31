import type { ReactNode, Ref } from "react";

/**
 * The way into an opened floor, right in the middle of the building (Jay, 31 December 2026). It stands still on the screen: tied to a point of the 3D home it moved
 * up to 50 pixels with the mouse, and nothing round it moves either. The child is the button or link itself.
 */
export function StepInside({ on, box, children }: { on: boolean; /** for a page that lets it fade with the scroll */ box?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={box} inert={!on} className={`step-inside pointer-events-none absolute inset-x-0 top-[41%] z-[12] flex justify-center transition-opacity duration-700 narrow:top-[38%] ${on ? "opacity-100" : "opacity-0"}`}>
      <div className="relative -mt-[30px] rounded-full outline-8 outline-lamp/20">{children}</div>
    </div>
  );
}
/** a door that stands open */
export const DOOR = (
  <svg aria-hidden="true" width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M1 18.5h16M3.5 18.5V2.2c0-.7.5-1.2 1.2-1.2h8.6c.7 0 1.2.5 1.2 1.2v16.3M3.5 1.6l6.3 2.5v15l-6.3-.6M7.6 10.9v.9" /></svg>
);
