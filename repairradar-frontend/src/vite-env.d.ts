/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_APP_TARGET?: 'admin' | 'field';
  readonly VITE_ADMIN_APP_URL?: string;
  readonly VITE_FIELD_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
