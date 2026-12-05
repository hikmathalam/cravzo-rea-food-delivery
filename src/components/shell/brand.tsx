import Link from "next/link";
import { Utensils } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" className="inline-flex w-fit shrink-0 items-center gap-2.5 text-[1.6rem] font-extrabold tracking-[-0.07em]" aria-label="Cravzo home">
      <span className="grid size-9 place-items-center rounded-[0.7rem] bg-primary text-[#1c130e]">
        <Utensils aria-hidden="true" size={19} strokeWidth={2.4} />
      </span>
      Cravzo<span aria-hidden="true" className="-ml-2 text-action">.</span>
    </Link>
  );
}
