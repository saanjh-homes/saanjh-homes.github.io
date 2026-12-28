"use client";
import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { CARS } from "@/data/cars";
import { COUNTRIES } from "@/data/countries";
import { groupOf, type HomeKey } from "@/data/floors";
import { HOMES } from "@/data/homes";
import { checkRequest, type RequestErrors, type RequestInput, type Topic } from "@/lib/request";

type State = "ready" | "sending" | "sent" | "failed" | "not-connected";
const STATIC = process.env.NEXT_PUBLIC_STATIC === "1";
const TEXT: Record<Topic, { send: string; note: string; thanks: string; next: string; message: string }> = {
  price: { send: "Ask for the price", note: "We use your details only to answer you.", thanks: "Thank you, we have your question", next: "We will write to you with the price and the floors that are still free.", message: "Anything we should know?" },
  visit: { send: "Send my request", note: "We use your details only to answer you about a visit.", thanks: "Thank you, we have your request", next: "We will write to you to find a day and an hour. If you can, come one hour before sunset.", message: "Anything we should know?" },
  contact: { send: "Send my message", note: "We use your details only to answer you.", thanks: "Thank you, we have your message", next: "We read every message ourselves and will write back to you.", message: "Your message" },
};
const FIELD = "w-full border-b bg-transparent pb-2.5 pt-1 text-lg outline-none transition-colors duration-300 focus:border-ink focus-visible:outline-none";

function Field({ id, name, label, error, optional, ...rest }: { id: string; name: string; label: string; error?: string; optional?: boolean } & ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={id} className="block text-[15px]">{label}{optional && <span className="text-ink/70"> (optional)</span>}</label>
      <input id={id} name={name} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className={`${FIELD} min-h-12 ${error ? "border-[#9a2f1d]" : "border-ink/40"}`} {...rest} />
      {error && <p id={`${id}-error`} className="mt-1.5 text-[15px] text-[#8a2616]">{error}</p>}
    </div>
  );
}

/** the same line as a field, with a list to choose from */
function Choice({ id, name, label, error, children, ...rest }: { id: string; name: string; label: string; error?: string; children: ReactNode } & ComponentProps<"select">) {
  return (
    <div>
      <label htmlFor={id} className="block text-[15px]">{label}</label>
      <select id={id} name={name} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className={`${FIELD} min-h-12 text-ellipsis [color-scheme:light] ${error ? "border-[#9a2f1d]" : "border-ink/40"}`} {...rest}>{children}</select>
      {error && <p id={`${id}-error`} className="mt-1.5 text-[15px] text-[#8a2616]">{error}</p>}
    </div>
  );
}

type Props = {
  topic: Topic;
  /** what the visitor was looking at: fills in the form for him */
  home?: HomeKey;
  floor?: number;
  car?: string;
  /** how much is filled in, 0 to 1. The tower on the contact page lights its floors with it */
  onFilled?: (part: number) => void;
  onSent?: () => void;
  className?: string;
};

/** The one form of the site: price, visit and message. Stands on light ground. */
export function RequestForm({ topic, home, floor = 0, car, onFilled, onSent, className = "" }: Props) {
  const id = useId();
  const words = TEXT[topic];
  const auto = CARS.find((c) => c.id === car);
  const own = home ?? (floor >= 1 && floor <= 40 ? HOMES[groupOf(floor)].key : undefined);
  const [state, setState] = useState<State>("ready");
  const [errors, setErrors] = useState<RequestErrors>({});
  const done = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  // on a phone the answer stands below the screen: bring it into view
  useEffect(() => {
    if (state === "failed" || state === "not-connected") answer.current?.scrollIntoView({ block: "nearest" });
  }, [state]);

  const filled = (form: HTMLFormElement) => {
    if (!onFilled) return;
    const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const parts = [v.name?.trim().length > 1, /@.+\./.test(v.email ?? ""), !!v.country, v.city?.trim().length > 1, !!v.phone?.trim(), !!v.home, v.message?.trim().length > 1];
    onFilled(parts.filter(Boolean).length / parts.length);
  };
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = { ...Object.fromEntries(new FormData(form)), topic } as unknown as RequestInput;
    const check = checkRequest(input);
    setErrors(check.errors);
    if (!check.data) {
      const first = Object.keys(check.errors)[0];
      (form.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    // GitHub Pages has no server that could send it: say so honestly
    if (STATIC) return setState("not-connected");
    setState("sending");
    try {
      const r = await fetch("/api/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...check.data, website: input.website }) });
      const body = (await r.json().catch(() => ({}))) as { code?: string; errors?: RequestErrors };
      if (r.ok) {
        setState("sent");
        onSent?.();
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
      <div className={`swap ${className}`}>
        <h2 ref={done} tabIndex={-1} className="t-lg outline-none">{words.thanks}</h2>
        <p className="mt-4 max-w-[44ch]">{words.next}</p>
      </div>
    );

  return (
    <form noValidate onSubmit={send} onInput={(e) => filled(e.currentTarget)} className={`grid gap-6 ${className}`}>
      <div className="grid gap-6 md:grid-cols-2">
        <Field id={`${id}-name`} name="name" label="Your name" autoComplete="name" error={errors.name} />
        <Field id={`${id}-email`} name="email" label="Email" type="email" inputMode="email" autoComplete="email" error={errors.email} />
        <Choice id={`${id}-country`} name="country" label="Your country or region" autoComplete="country-name" defaultValue="" error={errors.country}>
          <option value="">Please choose</option>
          {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
        </Choice>
        <Field id={`${id}-city`} name="city" label="Your city" autoComplete="address-level2" error={errors.city} />
        <Field id={`${id}-phone`} name="phone" label="Phone" type="tel" autoComplete="tel" optional />
        <Choice id={`${id}-home`} name="home" label="Which home do you like?" defaultValue={own ? HOMES.find((h) => h.key === own)?.name : ""}>
          <option value="">Not sure yet</option>
          {HOMES.map((h) => (
            <option key={h.key} value={h.name}>{h.name}, floors {h.from} to {h.to}</option>
          ))}
        </Choice>
      </div>
      <div>
        <label htmlFor={`${id}-message`} className="block text-[15px]">{words.message}{topic !== "contact" && <span className="text-ink/70"> (optional)</span>}</label>
        <textarea id={`${id}-message`} name="message" rows={2} aria-invalid={!!errors.message} aria-describedby={errors.message ? `${id}-message-error` : undefined} defaultValue={auto ? `I would like to know more about the ${auto.name} in ${auto.paint}.` : floor ? `I am interested in floor ${floor}.` : ""} className={`${FIELD} resize-y ${errors.message ? "border-[#9a2f1d]" : "border-ink/40"}`} />
        {errors.message && <p id={`${id}-message-error`} className="mt-1.5 text-[15px] text-[#8a2616]">{errors.message}</p>}
      </div>
      {/* for robots only, people never see it */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="flex flex-col items-start gap-4 md:flex-row md:items-center">
        <button type="submit" disabled={state === "sending"} className="cta w-full shrink-0 !bg-ink !text-stone before:!bg-line md:w-auto">{state === "sending" ? "Sending…" : words.send}</button>
        <p className="max-w-[46ch] text-[14px] text-ink/80">{words.note}</p>
      </div>
      <div ref={answer} role="alert" className="scroll-my-6">
        {state === "failed" && <p className="border-l-2 border-[#9a2f1d] pl-4">We could not send it. Please check your connection and try again.</p>}
        {state === "not-connected" && <p className="border-l-2 border-[#9a2f1d] pl-4">The form is checked and ready, but it is not connected to an inbox yet, so nothing was sent.{!STATIC && " The website owner has to add the address in the settings (REQUEST_WEBHOOK_URL)."}</p>}
      </div>
    </form>
  );
}
