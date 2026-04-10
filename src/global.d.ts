import type { HTMPreact } from "./options/htmPreact";

declare global {
  interface Window {
    htmPreact: HTMPreact;
  }
}
