import React, { createContext, useSyncExternalStore, useTransition } from "react";

export type TLayout = "grid" | "list";

const layoutListeners = new Set<() => void>();

const getLayoutFromLocalStorage = (): TLayout => {
  if (typeof window !== "undefined") {
    const layout = localStorage.getItem("layout");
    if (layout === "grid" || layout === "list") {
      return layout;
    }
  }
  return "grid";
};

const subscribeLayout = (callback: () => void) => {
  layoutListeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    layoutListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
};

export type TLayoutContext = {
  layout: TLayout;
  setLayout: (layout: TLayout) => void;
  isPending: boolean;
};

export const LayoutContext = createContext<TLayoutContext>({
  layout: getLayoutFromLocalStorage(),
  setLayout: () => {
    void 0;
  },
  isPending: false,
});

type TLayoutProvider = {
  children: React.ReactNode;
};
export const LayoutProvider = ({ children }: TLayoutProvider) => {
  const layout = useSyncExternalStore<TLayout>(subscribeLayout, getLayoutFromLocalStorage, () => "grid");
  const [isPending, startTransition] = useTransition();

  const onChangeLayout = (nextLayout: TLayout) => {
    startTransition(() => {
      localStorage.setItem("layout", nextLayout);
      layoutListeners.forEach((listener) => listener());
    });
  };

  return (
    <LayoutContext.Provider value={{ layout, setLayout: onChangeLayout, isPending }}>{children}</LayoutContext.Provider>
  );
};

export const useLayout = () => React.useContext(LayoutContext);
