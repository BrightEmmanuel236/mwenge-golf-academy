import { ChevronDown } from "lucide-react";

/** Native disclosure elements: keyboard accessible, no JavaScript required. */
export function FaqList({ items }: { items: { question: string; answer: React.ReactNode }[] }) {
  return (
    <div className="divide-line border-line divide-y border-y">
      {items.map((item) => (
        <details key={item.question} className="group py-1">
          <summary className="font-display text-fairway focus-visible:ring-canopy focus-visible:ring-offset-ivory flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 text-lg font-semibold focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{item.question}</span>
            <ChevronDown
              className="size-5 shrink-0 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-200"
              aria-hidden="true"
            />
          </summary>
          <div className="measure text-slate pb-5">{item.answer}</div>
        </details>
      ))}
    </div>
  );
}
