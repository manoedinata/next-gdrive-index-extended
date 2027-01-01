"use client";

import { type LucideProps } from "lucide-react";

import { type IconName, IconNamesArray, appIcons } from "~/lib/icons";
import { cn } from "~/lib/utils";

export { type IconName, IconNamesArray };

type Props = {
  name: IconName;
  className?: string;
  hideWrapper?: true;
  wrapperProps?: React.HTMLAttributes<HTMLSpanElement>;
} & LucideProps;

export default function Icon({ name, className, hideWrapper, wrapperProps, ...props }: Props) {
  const LucideIcon = appIcons[name] ?? appIcons.File;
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
