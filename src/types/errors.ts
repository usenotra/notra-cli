export type FriendlyError = {
  message: string;
  detail?: string;
  guidance?: string;
  exitCode: number;
};
