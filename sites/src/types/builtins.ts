import type { IconName } from "./icons";
import type { SiteStringKey } from "./site-strings";

export type CalloutVariant =
  | "note"
  | "tip"
  | "info"
  | "warning"
  | "check"
  | "danger";

export interface CalloutTone {
  icon: IconName;
  tone: string;
  /** The theme text naming the callout for screen readers. */
  label: SiteStringKey;
}

export interface AccordionProps {
  title: string;
  defaultOpen?: boolean;
}

export interface CalloutProps {
  variant?: CalloutVariant;
  title?: string;
}

export interface CardProps {
  title?: string;
  href?: string;
  img?: string;
  cta?: string;
}

export interface CardGroupProps {
  cols?: number;
}

export interface ChartProps {
  type: "bar" | "line";
  title: string;
  source: string;
  /** The table's numbers, added by the compiler. */
  data: ChartData;
}

export interface ChartData {
  prefix: string;
  suffix: string;
  rows: number[][];
}

/** The inner HTML of the table's cells, as the post wrote them. */
export interface ChartTable {
  header: string[];
  rows: string[][];
}

export interface ChartAxis {
  max: number;
  ticks: { value: number; label: string }[];
}

export interface ChartLabel {
  row: number;
  /** Percent of the chart's width. */
  width: number | undefined;
  phoneWidth: number | undefined;
  onPhone: boolean;
}

export interface CheckProps {
  title?: string;
}

export interface ColumnsProps {
  cols?: number;
}

export interface DangerProps {
  title?: string;
}

export interface FrameProps {
  caption?: string;
}

export interface InfoProps {
  title?: string;
}

export interface NoteProps {
  title?: string;
}

export interface StepProps {
  title?: string;
}

export interface TabProps {
  title: string;
}

export interface TipProps {
  title?: string;
}

export interface UpdateProps {
  label: string;
  description?: string;
}

export interface VideoProps {
  src: string;
  poster?: string;
  title?: string;
}

export interface WarningProps {
  title?: string;
}

export interface YouTubeProps {
  id: string;
  title?: string;
}
