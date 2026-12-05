import Link from "next/link";
import { Brand } from "./brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-container footer-inner">
        <div>
          <Brand />
          <p className="mt-3 text-sm text-muted">A food-ordering demo set in Mangaluru.</p>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <Link href="/restaurants">Restaurants</Link>
          <Link href="/search">Search</Link>
          <Link href="/account" prefetch={false}>Account</Link>
        </nav>
      </div>
    </footer>
  );
}
