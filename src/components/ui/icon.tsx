"use client";

import { type LucideProps, icons } from "lucide-react";

import { cn } from "~/lib/utils";

export type IconName = keyof typeof icons;
export const IconNamesArray = Object.keys(icons) as [IconName, ...IconName[]];

type Props = {
  name: keyof typeof icons;
  className?: string;
  hideWrapper?: true;
  wrapperProps?: React.HTMLAttributes<HTMLSpanElement>;
} & LucideProps;

export default function Icon({ name, className, hideWrapper, wrapperProps, ...props }: Props) {
  const LucideIcon = icons[name];
  const { className: wrapperClassName, ...restWrapperProps } = wrapperProps ?? {};

  if (hideWrapper) {
    return (
      <LucideIcon
        className={cn("size-4 stroke-current", className)}
        {...props}
      />
    );
  }

  return (
    <span
      className={cn("grid aspect-square h-fit w-fit place-items-center", wrapperClassName)}
      {...restWrapperProps}
    >
      <LucideIcon
        className={cn("size-4 stroke-current", className)}
        {...props}
      />
    </span>
  );
}
