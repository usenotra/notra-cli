/** Each line's color and dashes, so lines also differ without color. */
export const CHART_LINES = [
  { color: "var(--accent)", dash: undefined },
  { color: "var(--foreground)", dash: "7 4" },
  {
    color: "color-mix(in oklab, var(--accent) 55%, var(--muted-foreground))",
    dash: "2 4",
  },
  { color: "var(--muted-foreground)", dash: "12 4 2 4" },
] as const;

export const CHART_AXIS_STEPS = [1, 2, 2.5, 5, 10] as const;
export const CHART_AXIS_TICKS = 4;

export const CHART_LABEL_COUNTS = [5, 4, 3] as const;
/** Percent of the chart's width a label may take, by how many there are. */
export const CHART_LABEL_WIDTHS: Record<number, number> = {
  2: 48,
  3: 32,
  4: 21,
  5: 16,
};
export const CHART_UNEVEN_LABEL_WIDTH = 26;
