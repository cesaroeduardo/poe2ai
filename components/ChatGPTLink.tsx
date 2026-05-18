"use client";

import { type ComponentPropsWithoutRef } from "react";

export function ChatGPTLink({ children, ...props }: ComponentPropsWithoutRef<"a">) {
  return <a {...props}>{children}</a>;
}
