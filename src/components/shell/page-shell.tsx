import type { ReactNode } from "react";
import Link from "next/link";

type Props = {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: { href: string; label: string };
  children?: ReactNode;
};

export function PageShell({ title, description, icon, action, children }: Props) {
  return (
    <section className="site-container page-section">
      <div className="page-intro">
        {icon && <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-secondary text-action">{icon}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <Link className="action-link mt-6" href={action.href}>{action.label}</Link>}
      {children}
    </section>
  );
}
