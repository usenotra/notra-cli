export type OAuthCallback = {
  redirectUri: string;
  code: Promise<string>;
  startTimeout: (timeoutMs: number) => void;
  close: () => void;
};

export type OAuthAuthorizationParameters = {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
};
