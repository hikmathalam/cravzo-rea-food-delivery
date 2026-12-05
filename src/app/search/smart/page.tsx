import type { Metadata } from "next";
import Link from "next/link";
import { getDiscovery } from "@/features/discovery/data";
import { SmartFinder } from "@/features/smart-food/finder";
import { smartAIConfigured } from "@/features/smart-food/provider";

export const metadata: Metadata = { title: "Smart Food Finder" };

export default async function SmartFoodPage() {
  const { zone } = await getDiscovery();
  return (
    <div className="site-container page-section smart-food">
      <header className="catalog-heading">
        <Link className="text-link" href="/search">Regular search</Link>
        <h1>Cravzo Smart Food Finder</h1>
        <p>{zone ? `Search for dishes serving ${zone.name} using your own words.` : "Describe the food you want to find."}</p>
      </header>
      <SmartFinder aiConfigured={smartAIConfigured()} />
    </div>
  );
}
