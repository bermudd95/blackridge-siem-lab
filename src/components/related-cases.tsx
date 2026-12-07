import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  moduleLabel,
  relatedCasesFor,
  type CaseModule,
} from "@/lib/case-links";

export function RelatedCasesPanel({
  module,
  id,
}: {
  module: CaseModule;
  id: string;
}) {
  const related = relatedCasesFor(module, id);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Related cases</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-[12px] text-muted-foreground">
          Curated lab associations across SIEM, converged LP, and freight modules — not automated
          correlation.
        </p>
        {related.length === 0 ? (
          <p className="text-sm text-muted-foreground">No cross-module links seeded for this case.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {related.map((r) => (
              <li key={`${r.module}:${r.id}`}>
                <Link
                  to={r.href}
                  className="flex flex-col gap-1 rounded-sm border border-border bg-background/50 px-3 py-2 transition-colors hover:border-primary/40"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="medium">{moduleLabel(r.module)}</Badge>
                    <span className="font-mono text-[11px] text-subtle">{r.id}</span>
                    <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">{r.label}</p>
                  <p className="text-[12px] text-muted-foreground">{r.reason}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
