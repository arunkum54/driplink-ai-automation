"use client";
import React from "react";
import Image from "next/image";
import { cn, getInitials } from "@/lib/utils";

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizes = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-[12px]",
  md: "w-10 h-10 text-[14px]",
  lg: "w-12 h-12 text-[16px]",
  xl: "w-16 h-16 text-[20px]",
};

const sizePx = { xs: 24, sm: 32, md: 40, lg: 48, xl: 64 };

const gradients = [
  "from-[#7C5CFC] to-[#FF4D8F]",
  "from-[#22D07A] to-[#7C5CFC]",
  "from-[#FF6B35] to-[#FFB547]",
  "from-[#FF4D8F] to-[#FFB547]",
];

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const gradientIndex = name.charCodeAt(0) % gradients.length;

  if (src) {
    return (
      <Image
        src={src}
        alt={name}
        width={sizePx[size]}
        height={sizePx[size]}
        className={cn("rounded-full object-cover flex-shrink-0", sizes[size], className)}
      />
    );
  }

  return (
    <div
      className={cn(
        "rounded-full flex items-center justify-center font-semibold text-white flex-shrink-0 bg-gradient-to-br",
        gradients[gradientIndex],
        sizes[size],
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}
