/** The four materials of a home, each with its colour. */
export function Swatches({ items, className = "" }: { items: [name: string, colour: string][]; className?: string }) {
  return (
    <ul aria-label="Materials" className={`flex flex-wrap gap-x-5 gap-y-2 text-[14px] ${className}`}>
      {items.map(([name, colour]) => (
        <li key={name} className="flex items-center gap-2">
          <span aria-hidden="true" className="size-4 rounded-full shadow-[inset_0_0_0_1px_rgb(232_229_222/0.35)]" style={{ backgroundColor: colour }} />
          {name}
        </li>
      ))}
    </ul>
  );
}
