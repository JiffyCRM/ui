import Image from "next/image";
import { cn } from "cn";

/**
 * JiffyCRM ball logo (public/jiffy.svg). The ball is a white radial gradient
 * on a transparent background, so it is inverted in light mode to render as
 * a black ball; dark mode keeps the original white ball.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/jiffy.svg"
      alt="JiffyCRM logo"
      width={24}
      height={24}
      className={cn("size-6 invert dark:invert-0", className)}
    />
  );
}
