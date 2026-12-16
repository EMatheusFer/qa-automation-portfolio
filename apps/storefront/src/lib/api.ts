/**
 * Shared API configuration for the storefront.
 *
 * The base URL is configurable at build time with `VITE_API_BASE_URL`
 * (for example when the demo is deployed somewhere else); locally it
 * points at the API workspace's default address.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:3333").replace(
  /\/+$/,
  "",
);
