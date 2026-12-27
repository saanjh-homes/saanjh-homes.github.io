export type VisitInput = { name: string; email: string; phone: string; floors: string; message: string; website?: string };
export type VisitErrors = Partial<Record<"name" | "email" | "message", string>>;

const cut = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** The same check runs in the browser and on the server. */
export function checkVisit(v: Partial<VisitInput>): { data: VisitInput | null; errors: VisitErrors } {
  const d: VisitInput = { name: cut(v.name, 120), email: cut(v.email, 200), phone: cut(v.phone, 40), floors: cut(v.floors, 60), message: cut(v.message, 2000) };
  const errors: VisitErrors = {};
  if (d.name.length < 2) errors.name = "Please write your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errors.email = "Please write an email address like name@example.com.";
  return { data: Object.keys(errors).length ? null : d, errors };
}
