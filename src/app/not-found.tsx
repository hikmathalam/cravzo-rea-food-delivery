import { MapPinOff } from "lucide-react";
import { PageShell } from "@/components/shell/page-shell";

export default function NotFound() {
  return (
    <PageShell title="Page not found" description="This page is unavailable. You can continue browsing from the home page."
      icon={<MapPinOff size={23} />} action={{ href: "/", label: "Back to Cravzo" }} />
  );
}
