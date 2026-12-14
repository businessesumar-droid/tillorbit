"use client";

import { AnimatedNumber } from "./animated-number";
import { formatPKR } from "@/lib/format-pkr";

export type StatValue =
  | { kind: "money-count"; amount: number; count: number }
  | { kind: "money"; amount: number }
  | { kind: "count"; count: number }
  | { kind: "text"; text: string };

export function StatCardValue({ value }: { value: StatValue }) {
  if (value.kind === "text") return <>{value.text}</>;
  if (value.kind === "count") {
    return <AnimatedNumber value={value.count} format={(n) => String(n)} />;
  }
  if (value.kind === "money") {
    return <AnimatedNumber value={value.amount} format={formatPKR} />;
  }
  return (
    <>
      <AnimatedNumber value={value.amount} format={formatPKR} /> (
      <AnimatedNumber value={value.count} format={(n) => String(n)} />)
    </>
  );
}
