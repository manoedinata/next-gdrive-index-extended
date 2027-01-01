"use client";

import { type DependencyList, useEffect, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {
  void 0;
};

export default function useLoading(awaitFor?: () => Promise<void>, deps: DependencyList = []) {
  const isHydrating = useSyncExternalStore(
    emptySubscribe,
    () => false,
    () => true,
  );
  const [asyncLoading, setAsyncLoading] = useState<boolean>(Boolean(awaitFor));

  useEffect(() => {
    if (!awaitFor) return;
    let active = true;
    void awaitFor().finally(() => {
      if (active) setAsyncLoading(false);
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return awaitFor ? asyncLoading : isHydrating;
}
