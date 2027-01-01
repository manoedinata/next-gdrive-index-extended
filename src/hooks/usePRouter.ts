import { useRouter as useNextRouter } from "next/navigation";
import NProgress from "nprogress";
import { useMemo } from "react";

/**
 * Custom useRouter hook that add NProgress to the router
 * Why? Because NProgress is not working with Next.js router
 * So we need to add it manually
 */
export default function useRouter() {
  const router = useNextRouter();

  return useMemo(
    () => ({
      ...router,
      push: (...args: Parameters<typeof router.push>) => {
        NProgress.start();
        return router.push(...args);
      },
    }),
    [router],
  );
}
