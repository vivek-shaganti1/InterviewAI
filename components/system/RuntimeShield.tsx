"use client";

import { useEffect } from "react";
import { injectRuntimeShield } from "@/lib/runtime/runtime-shield";

export function RuntimeShield() {
  useEffect(() => {
    injectRuntimeShield();
  }, []);

  return null;
}
