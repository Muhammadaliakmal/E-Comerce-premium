/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the CartFlow API. Prefixed VITE_PUBLIC_ so it may reach the client bundle
   *  (Article IX). Unset in dev — the client falls back to the local API on :4000. */
  readonly VITE_PUBLIC_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
