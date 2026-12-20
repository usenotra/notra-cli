type ThemeRegistryIndexItem = {
  name: string;
  title: string;
  tag?: string;
  audience?: string;
  kinds: string[];
  version: string;
  url?: string;
};

export type ThemeRegistryIndex = {
  name?: string;
  homepage?: string;
  items: ThemeRegistryIndexItem[];
};

export type ThemeRegistryFile = {
  path: string;
  target: string;
  content: string;
};

export type ThemeRegistryItem = {
  name: string;
  type: 'notra:theme';
  title?: string;
  description?: string;
  version?: string;
  files: ThemeRegistryFile[];
};

type ThemeFileStatus = 'created' | 'updated' | 'unchanged';

type ThemeFilePlan = {
  /** Site-relative, like `themes/paper/theme.css`. */
  target: string;
  absolute: string;
  content: string;
  status: ThemeFileStatus;
};

type BlogJsonStatus = 'created' | 'updated' | 'unchanged' | 'skipped';

export type ThemeInstallPlan = {
  item: ThemeRegistryItem;
  directory: string;
  files: ThemeFilePlan[];
  /** Files already in the theme folder that this version does not ship. */
  extraFiles: string[];
  blogJson: { status: BlogJsonStatus; content?: string };
};