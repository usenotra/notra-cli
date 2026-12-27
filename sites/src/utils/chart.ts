import type { Element } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { visit } from "unist-util-visit";

import {
  CHART_AXIS_STEPS,
  CHART_AXIS_TICKS,
  CHART_LABEL_COUNTS,
  CHART_LABEL_WIDTHS,
  CHART_UNEVEN_LABEL_WIDTH,
} from "../constants/chart";
import type {
  ChartAxis,
  ChartData,
  ChartLabel,
  ChartTable,
} from "../types/builtins";

const numberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 10,
});

/** Reads the cells of the Markdown table a post put inside <Chart>. */
export function chartTable(html: string): ChartTable {
  const rows: string[][] = [];
  visit(fromHtml(html, { fragment: true }), "element", (row) => {
    if (row.tagName === "tr") {
      rows.push(
        row.children
          .filter(
            (cell): cell is Element =>
              cell.type === "element" && ["th", "td"].includes(cell.tagName)
          )
          .map((cell) => toHtml(cell.children))
      );
    }
  });
  const [header = [], ...body] = rows;
  return { header, rows: body };
}

/** A label for the drawing, which screen readers skip, without its links. */
export function chartDrawingLabel(html: string): string {
  const tree = fromHtml(html, { fragment: true });
  visit(tree, "element", (element) => {
    if (element.tagName === "a") {
      element.tagName = "span";
      element.properties = {};
    }
  });
  return toHtml(tree);
}

/** A scale from 0 to a round number at or above the largest value. */
export function chartAxis({ prefix, suffix, rows }: ChartData): ChartAxis {
  const largest = Math.max(0, ...rows.flat()) || 1;
  const rough = largest / CHART_AXIS_TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    (CHART_AXIS_STEPS.find((candidate) => candidate * magnitude >= rough) ??
      10) * magnitude;
  const count = Math.ceil(largest / step - 1e-9);
  const ticks = Array.from({ length: count + 1 }, (_, index) => {
    const value = Number((index * step).toPrecision(12));
    return { value, label: `${prefix}${numberFormat.format(value)}${suffix}` };
  });
  return { max: ticks.at(-1)?.value ?? 1, ticks };
}

/**
 * The rows whose label goes under a line chart: the first, the last and evenly
 * spaced ones between, or the middle one. Widths keep them from overlapping.
 */
export function chartLabels(count: number): ChartLabel[] {
  const last = count - 1;
  const labels =
    last < 2
      ? 2
      : (CHART_LABEL_COUNTS.find(
          (labelCount) => last % (labelCount - 1) === 0
        ) ?? 3);
  const isEven = last % (labels - 1) === 0;
  const width = isEven ? CHART_LABEL_WIDTHS[labels] : CHART_UNEVEN_LABEL_WIDTH;
  const middleWidth = isEven ? CHART_LABEL_WIDTHS[3] : CHART_UNEVEN_LABEL_WIDTH;
  return Array.from({ length: labels }, (_, index) => {
    const isMiddle = index * 2 === labels - 1;
    return {
      row: Math.round((index * last) / (labels - 1)),
      width,
      onPhone: index === 0 || index === labels - 1 || isMiddle,
      phoneWidth: labels % 2 === 0 ? CHART_LABEL_WIDTHS[2] : middleWidth,
    };
  });
}
