"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md";
  className?: string;
}

export default function UserAvatar({
  name,
  email,
  avatarUrl,
  size = "sm",
  className,
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = ((name || email || "U").trim().charAt(0) || "U").toUpperCase();
  const dim = size === "md" ? "h-10 w-10 text-sm" : "h-8 w-8 text-xs";

  if (avatarUrl && !imgFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name || email || "User profile photo"}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={cn(
          dim,
          "rounded-full object-cover border border-[var(--line)] bg-[var(--surface)] shrink-0",
          className
        )}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        dim,
        "rounded-full bg-[var(--accent)] text-white font-bold flex items-center justify-center shrink-0",
        className
      )}
    >
      {initial}
    </div>
  );
}
