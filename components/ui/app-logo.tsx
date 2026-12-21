"use client";

import clsx from "clsx";
import { Server } from "lucide-react";
import { useState } from "react";

export type AppLogoProps = {
  logoPath?: string | null;
  appName?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

const SIZE_CLASSES: Record<NonNullable<AppLogoProps["size"]>, { img: string; box: string; icon: string }> = {
  sm: { img: "size-6 rounded object-contain", box: "size-6 rounded", icon: "size-3.5" },
  md: { img: "size-7 rounded-md object-contain", box: "size-7 rounded-md", icon: "size-4" },
  lg: {
    img: "size-10 rounded-xl object-contain",
    box: "size-10 rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]",
    icon: "size-5",
  },
  xl: {
    img: "h-12 w-auto max-w-[180px] rounded-xl object-contain",
    box: "size-14 rounded-xl",
    icon: "size-7",
  },
};

export default function AppLogo({
  logoPath,
  appName = "DataGuard",
  size = "sm",
  className,
}: AppLogoProps) {
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const showImage = Boolean(logoPath && failedPath !== logoPath);
  const styles = SIZE_CLASSES[size];

  if (showImage && logoPath) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoPath}
        alt={appName}
        onError={() => setFailedPath(logoPath)}
        className={clsx("shrink-0", styles.img, className)}
      />
    );
  }

  return (
    <span
      className={clsx(
        "flex shrink-0 items-center justify-center bg-ops-accent text-ops-accent-fg",
        styles.box,
        className,
      )}
    >
      <Server aria-hidden="true" className={styles.icon} />
    </span>
  );
}
