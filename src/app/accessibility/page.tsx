import type { Metadata } from "next";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "Accessibility information for OmniToolz.",
  alternates: { canonical: "/accessibility" },
};

export default function AccessibilityPage() {
  return (
    <article className="max-w-3xl">
      <h1 className="text-display-sm font-bold tracking-tight text-ink break-words sm:text-display-lg">Accessibility</h1>
      <div className="mt-8 space-y-6 text-base leading-relaxed text-ink-soft">
        <p>
          OmniToolz supports keyboard navigation, visible focus indicators, semantic headings, reduced
          motion preferences, and labelled controls throughout the shared interface.
        </p>
        <section>
          <h2 className="text-display-sm font-semibold text-ink">Known limitations</h2>
          <p className="mt-2">
            Canvas-based tools such as signing, cropping and touch-up editing have limited support for
            non-pointer input. Use the issue tracker to report a barrier or request an alternative
            interaction.
          </p>
        </section>
        <p>
          If a page is difficult to use with your assistive technology, please report the route,
          browser and interaction that failed through the <a className="font-medium text-brand underline" href={site.github.issuesUrl} target="_blank" rel="noopener noreferrer">issue tracker</a>.
        </p>
      </div>
    </article>
  );
}

