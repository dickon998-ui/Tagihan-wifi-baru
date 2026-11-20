import { Wifi } from "lucide-react";
import { cn } from "@/lib/utils";

/** Logo perusahaan bila diunggah, selain itu ikon WiFi bawaan. */
export default function CompanyLogo({
  logo,
  className,
  fallbackClassName,
  testid,
}: {
  logo: string;
  className?: string;
  fallbackClassName?: string;
  testid?: string;
}) {
  if (logo) {
    return (
      <img
        src={logo}
        alt="Logo perusahaan"
        className={cn("size-10 shrink-0 rounded-xl bg-white object-contain p-0.5", className)}
        data-testid={testid}
      />
    );
  }
  return (
    <div
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", fallbackClassName, className)}
      data-testid={testid}
    >
      <Wifi className="size-5" />
    </div>
  );
}
