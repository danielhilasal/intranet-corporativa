/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'false' desactiva el modo demo en `npm run dev`. */
  readonly VITE_MODO_DEMO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
