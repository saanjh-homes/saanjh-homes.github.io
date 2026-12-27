"use client";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { CARS } from "@/data/cars";
import { GROUPS, groupOf } from "@/data/floors";
import { checkVisit, type VisitErrors, type VisitInput } from "@/lib/visit";

type State = "ready" | "sending" | "sent" | "failed" | "not-connected";

const FIELD = "peer w-full border-b bg-transparent pb-2.5 pt-1 text-lg outline-none transition-colors duration-300 focus:border-ink focus-visible:outline-none";

function Field({ name, label, error, optional, ...rest }: { name: string; label: string; error?: string; optional?: boolean } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={name} className="block text-[15px]">{label}{optional && <span className="text-ink/70"> (optional)</span>}</label>
      <input id={name} name={name} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} className={`${FIELD} min-h-12 ${error ? "border-[#9a2f1d]" : "border-ink/40"}`} {...rest} />
      {error && <p id={`${name}-error`} className="mt-1.5 text-[15px] text-[#8a2616]">{error}</p>}
    </div>
  );
}

export function VisitForm() {
  const q = useSearchParams();
  const car = CARS.find((c) => c.id === q.get("car"));
  const asked = Number(q.get("floor"));
  const floor = asked >= 1 && asked <= 40 ? GROUPS[groupOf(asked)] : null;
  const [state, setState] = useState<State>("ready");
  const [errors, setErrors] = useState<VisitErrors>({});
  const done = useRef<HTMLHeadingElement>(null);

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = Object.fromEntries(new FormData(form)) as unknown as VisitInput;
    const check = checkVisit(input);
    setErrors(check.errors);
    if (!check.data) {
      const first = Object.keys(check.errors)[0];
      (form.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    // GitHub Pages has no server that could send it: say so honestly
    if (process.env.NEXT_PUBLIC_STATIC === "1") return setState("not-connected");
    setState("sending");
    try {
      const r = await fetch("/api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...check.data, website: input.website }) });
      const body = (await r.json().catch(() => ({}))) as { code?: string; errors?: VisitErrors };
      if (r.ok) {
        setState("sent");
        requestAnimationFrame(() => done.current?.focus());
      } else {
        if (body.errors) setErrors(body.errors);
        setState(body.code === "not-connected" ? "not-connected" : "failed");
      }
    } catch {
      setState("failed");
    }
  };

  if (state === "sent")
    return (
      <div className="swap">
        <h2 ref={done} tabIndex={-1} className="t-xl outline-none">Thank you, we have your request</h2>
        <p className="mt-5 max-w-[44ch] text-lg">We will write to you to find a day and an hour. If you can, come one hour before sunset.</p>
      </div>
    );

  return (
    <form noValidate onSubmit={send} className="grid gap-7">
      <div className="grid gap-7 md:grid-cols-2">
        <Field name="name" label="Your name" autoComplete="name" error={errors.name} />
        <Field name="email" label="Email" type="email" inputMode="email" autoComplete="email" error={errors.email} />
        <Field name="phone" label="Phone" type="tel" autoComplete="tel" optional />
        <div>
          <label htmlFor="floors" className="block text-[15px]">Which floors do you like?</label>
          <select id="floors" name="floors" defaultValue={floor ? floor.name : ""} className={`${FIELD} min-h-12 border-ink/40 [color-scheme:light]`}>
            <option value="">Not sure yet</option>
            {GROUPS.map((g) => (
              <option key={g.name} value={g.name}>{g.name}, {g.from} to {g.to}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="message" className="block text-[15px]">Anything we should know?<span className="text-ink/70"> (optional)</span></label>
        <textarea id="message" name="message" rows={3} defaultValue={car ? `I would like to see the ${car.name} in ${car.paint}.` : ""} className={`${FIELD} resize-y border-ink/40`} />
      </div>
      {/* for robots only, people never see it */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="flex flex-col items-start gap-5 md:flex-row md:items-center">
        <button type="submit" disabled={state === "sending"} className="cta w-full shrink-0 !bg-ink !text-stone before:!bg-line md:w-auto">{state === "sending" ? "Sending…" : "Send my request"}</button>
        <p className="max-w-[46ch] text-[15px] text-ink/80">We use your details only to answer you about a visit.</p>
      </div>
      <div role="alert">
        {state === "failed" && <p className="border-l-2 border-[#9a2f1d] pl-4">We could not send your request. Please check your connection and try again.</p>}
        {state === "not-connected" && <p className="border-l-2 border-[#9a2f1d] pl-4">The form is checked and ready, but it is not connected to an inbox yet, so nothing was sent.{process.env.NEXT_PUBLIC_STATIC !== "1" && " The website owner has to add the address in the settings (VISIT_WEBHOOK_URL)."}</p>}
      </div>
    </form>
  );
}
