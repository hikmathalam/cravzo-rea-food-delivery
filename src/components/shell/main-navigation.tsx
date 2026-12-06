"use client";

import { Search, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBasketCount } from "@/features/cart/basket";
import { CartDrawer } from "@/features/cart/cart-drawer";

export function MainNavigation({ signedIn, zone }: { signedIn: boolean; zone: string | null }) {
  const pathname = usePathname();
  const count = useBasketCount();
  const links = [
    { href: "/restaurants", label: "Restaurants", Icon: Store },
    { href: "/search", label: "Search", Icon: Search },
    { href: signedIn ? "/account" : "/login", label: signedIn ? "Account" : "Log in", Icon: UserRound },
  ];

  return (
    <nav className="main-navigation" aria-label="Main navigation">
      {links.map(({ href, label, Icon }) => (
        <Link key={href} href={href}
          aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
          className="navigation-link" prefetch={false}>
          <Icon aria-hidden="true" size={18} />
          <span>{label}</span>
        </Link>
      ))}
      <CartDrawer zone={zone} count={count} isCartPage={pathname === "/cart"} />
    </nav>
  );
}
