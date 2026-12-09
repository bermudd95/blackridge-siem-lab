import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Shield, Store, Truck } from "lucide-react";
import {
  MODULE_HOME,
  MODULE_META,
  writeWorkspace,
  type WorkspaceModule,
} from "@/lib/workspace";

export const Route = createFileRoute("/")({ component: DirectoryPage });

const OPTIONS: {
  id: WorkspaceModule;
  icon: typeof Shield;
}[] = [
  { id: "siem", icon: Shield },
  { id: "lp", icon: Store },
  { id: "freight", icon: Truck },
];

function DirectoryPage() {
  const navigate = useNavigate();

  function enter(module: WorkspaceModule) {
    writeWorkspace(module);
    void navigate({ to: MODULE_HOME[module] });
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-5xl flex-col justify-center gap-8 px-4 py-10 md:px-8">
      <header className="max-w-2xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Meridian Capital · Training lab
        </p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight md:text-3xl">
          Select a workspace
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Blackridge is split into three independent training planes. Choose one to open its
          cases, sources, and tools. This is a lab directory only — not a real login.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {OPTIONS.map(({ id, icon: Icon }) => {
          const meta = MODULE_META[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => enter(id)}
              className="group flex flex-col rounded-lg border border-border bg-card p-5 text-left transition-colors hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-sm border border-border bg-background">
                  <Icon className="size-5 text-primary" />
                </span>
                <div>
                  <p className="text-base font-medium">{meta.title}</p>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {meta.short}
                  </p>
                </div>
              </div>
              <p className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">
                {meta.description}
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm text-foreground">
                Enter workspace
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-subtle">
        Synthetic data only. Sign out from any workspace returns here.
      </p>
    </div>
  );
}
