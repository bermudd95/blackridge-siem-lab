import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  Bot,
  Database,
  FileText,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  Store,
  Truck,
  X,
} from "lucide-react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatNowPT } from "@/lib/time";
import { ATTACKS } from "@/lib/siem/attacks";
import {
  clearWorkspace,
  MODULE_META,
  moduleFromPath,
  readWorkspace,
  writeWorkspace,
  type WorkspaceModule,
} from "@/lib/workspace";

type NavItem = {
  to: string;
  label: string;
  icon: typeof Activity;
};

const SIEM_NAV: NavItem[] = [
  { to: "/overview", label: "Overview", icon: Activity },
  { to: "/search", label: "Search", icon: Search },
  { to: "/sources", label: "Sources", icon: Database },
  { to: "/incidents", label: "Incidents", icon: ShieldAlert },
  { to: "/agent", label: "Triage Agent", icon: Bot },
  { to: "/report", label: "Briefing", icon: FileText },
];

const LP_NAV: NavItem[] = [
  { to: "/converged", label: "Cases", icon: Store },
  { to: "/lp-sources", label: "Sources", icon: Database },
  { to: "/lp-agent", label: "Triage Agent", icon: Bot },
];

const FREIGHT_NAV: NavItem[] = [
  { to: "/freight-queue", label: "Case queue", icon: Truck },
  { to: "/freight-sources", label: "Sources", icon: Database },
];

function navFor(module: WorkspaceModule): NavItem[] {
  if (module === "lp") return LP_NAV;
  if (module === "freight") return FREIGHT_NAV;
  return SIEM_NAV;
}

function Clock() {
  const [now, setNow] = useState(() => formatNowPT());
  useEffect(() => {
    const tick = () => setNow(formatNowPT());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{now}</span>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceModule | null>(null);

  const isDirectory = pathname === "/";

  useEffect(() => {
    if (isDirectory) {
      setWorkspace(null);
      return;
    }
    const fromPath = moduleFromPath(pathname);
    const stored = readWorkspace();
    const next = fromPath ?? stored;
    if (next) {
      writeWorkspace(next);
      setWorkspace(next);
    } else {
      setWorkspace(stored);
    }
  }, [pathname, isDirectory]);

  const nav = useMemo(() => (workspace ? navFor(workspace) : []), [workspace]);
  const openIncidents = ATTACKS.filter((a) => a.status !== "eradicated").length;
  const moduleLabel = workspace ? MODULE_META[workspace].title : null;

  function signOut() {
    clearWorkspace();
    setWorkspace(null);
    setOpen(false);
    void navigate({ to: "/" });
  }

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <p className="no-print bg-banner px-4 py-1.5 text-center text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          TRAINING ENVIRONMENT · LAB TELEMETRY · MERIDIAN CAPITAL
        </p>
        <header className="no-print sticky top-0 z-40 flex items-center gap-3 border-b border-border bg-background/95 px-3 py-2.5 backdrop-blur-sm md:px-4">
          {!isDirectory ? (
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          ) : null}
          <Link to="/" onClick={() => clearWorkspace()} className="flex min-w-0 items-baseline gap-2">
            <span className="font-medium tracking-[0.16em] text-sm">BLACKRIDGE</span>
            <span className="hidden text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:inline">
              {moduleLabel ? `${moduleLabel} workspace` : "Lab directory"}
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Clock />
            {!isDirectory ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="gap-1.5"
                onClick={signOut}
              >
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            ) : null}
          </div>
        </header>

        <div className="flex flex-1">
          {!isDirectory && workspace ? (
            <aside
              className={cn(
                "no-print z-30 border-border bg-card md:static md:flex md:w-52 md:shrink-0 md:flex-col md:border-r",
                open ? "fixed inset-x-0 top-[4.75rem] border-b p-2 md:top-auto" : "hidden md:flex",
              )}
            >
              <nav className="flex flex-col gap-0.5 p-2">
                {nav.map((item) => {
                  const active =
                    item.to === "/overview" || item.to === "/converged" || item.to === "/freight-queue"
                      ? pathname === item.to || pathname.startsWith(`${item.to}/`)
                      : pathname.startsWith(item.to);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-2.5 rounded-sm px-3 text-sm transition-colors",
                        active
                          ? "bg-accent text-foreground"
                          : "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                      {item.to === "/incidents" ? (
                        <span className="ml-auto font-mono text-[11px] tabular-nums text-critical">
                          {openIncidents}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-auto hidden space-y-2 px-4 pb-4 md:block">
                <p className="text-[11px] leading-relaxed text-subtle">
                  {MODULE_META[workspace].short} · synthetic lab data
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2 px-0 text-muted-foreground"
                  onClick={signOut}
                >
                  <LogOut className="size-3.5" />
                  Sign out to directory
                </Button>
              </div>
            </aside>
          ) : null}
          <main className="min-w-0 flex-1">{children}</main>
        </div>
        <Toaster theme="dark" position="bottom-right" richColors={false} />
      </div>
    </TooltipProvider>
  );
}
