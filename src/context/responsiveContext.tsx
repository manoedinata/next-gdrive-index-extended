import React, { createContext, useCallback, useSyncExternalStore } from "react";

const DefaultQuery = "(min-width: 768px)";
export type TResponsiveContext = {
  isDesktop: boolean;
  isMobile: boolean;
};
export const ResponsiveContext = createContext<TResponsiveContext>({ isDesktop: true, isMobile: false });

type TResponsiveProvider = {
  query?: string;
  children: React.ReactNode;
};
export const ResponsiveProvider = ({ query = DefaultQuery, children }: TResponsiveProvider) => {
  const subscribe = useCallback(
    (callback: () => void) => {
      const mql = matchMedia(query);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    [query],
  );
  const getSnapshot = useCallback(() => matchMedia(query).matches, [query]);
  const isDesktop = useSyncExternalStore(subscribe, getSnapshot, () => true);

  return (
    <ResponsiveContext.Provider value={{ isDesktop, isMobile: !isDesktop }}>{children}</ResponsiveContext.Provider>
  );
};

export const useResponsive = () => {
  const context = React.useContext(ResponsiveContext);
  if (!context) {
    throw new Error("useResponsive must be used within a ResponsiveProvider");
  }

  return context;
};
