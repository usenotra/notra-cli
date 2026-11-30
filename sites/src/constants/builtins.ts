import type { CalloutTone, CalloutVariant } from "../types/builtins";

export const CARD_GROUP_GRID: Record<number, string> = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

export const CALLOUT_TONES: Record<CalloutVariant, CalloutTone> = {
  note: { icon: "info", tone: "var(--muted-foreground)", label: "calloutNote" },
  info: { icon: "info", tone: "var(--info)", label: "calloutInfo" },
  tip: { icon: "lightbulb", tone: "var(--success)", label: "calloutTip" },
  check: {
    icon: "circle-check",
    tone: "var(--success)",
    label: "calloutCheck",
  },
  warning: {
    icon: "triangle-alert",
    tone: "var(--warning)",
    label: "calloutWarning",
  },
  danger: {
    icon: "octagon-alert",
    tone: "var(--destructive)",
    label: "calloutDanger",
  },
};
