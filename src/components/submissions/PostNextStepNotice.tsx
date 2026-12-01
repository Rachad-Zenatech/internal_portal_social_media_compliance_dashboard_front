import type { ReactNode } from "react";

export default function PostNextStepNotice({ title, note, actions, stacked }: {
  title: string; note: string; actions: ReactNode; stacked: boolean;
}) {
  const layout = stacked ? "flex-col items-start" : "flex-wrap items-center justify-between";
  return <section className="border-y border-border/70 bg-muted/30 px-5 py-3">
    <div className={"flex gap-3 " + layout}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {note && <p className="text-[11px] text-muted-foreground">{note}</p>}
      </div>
      {actions && <div className="min-w-0">{actions}</div>}
    </div>
  </section>;
}
