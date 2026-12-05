"use client";

import { CircleAlert } from "lucide-react";
import { PageShell } from "@/components/shell/page-shell";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PageShell title="This page could not load" description="Try loading this page again."
      icon={<CircleAlert size={23} />}>
      <button className="action-link mt-6" type="button" onClick={reset}>Try again</button>
    </PageShell>
  );
}
