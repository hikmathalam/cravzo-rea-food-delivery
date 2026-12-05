import { getCurrentSession } from "@/features/auth/session";
import { getDiscovery } from "@/features/discovery/data";
import { LocationSelector } from "@/features/discovery/location-selector";
import { Brand } from "./brand";
import { MainNavigation } from "./main-navigation";

export async function SiteHeader() {
  const [{ catalog, zone }, session] = await Promise.all([getDiscovery(), getCurrentSession()]);

  return (
    <header className="site-header">
      <div className="site-container header-inner">
        <Brand />
        <LocationSelector zones={catalog?.zones ?? []} selected={zone} />
        <MainNavigation signedIn={Boolean(session)} zone={zone?.slug ?? null} />
      </div>
    </header>
  );
}
