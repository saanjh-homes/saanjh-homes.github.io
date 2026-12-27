"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="shell flex min-h-screen-s flex-col items-start justify-center gap-6 bg-slate">
      <h1 className="max-w-[14ch] t-hero">Something went wrong here</h1>
      <p className="max-w-[40ch] text-lg">Please load this part again. If it still does not work, come back in a few minutes.</p>
      <button type="button" className="cta" onClick={reset}>Load it again</button>
    </div>
  );
}
