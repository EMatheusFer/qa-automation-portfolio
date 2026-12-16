// Only the latin and latin-ext subsets ship: they cover English and PT-BR.
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-ext-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-ext-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-ext-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-ext-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-ext-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-ext-600.css";
import { createApp } from "vue";
import App from "./App.vue";
import { useSession } from "./auth/useSession";
import { createStoreRouter } from "./router";
import "./style.css";

// Start the session check immediately so the header reflects the real
// state as soon as GET /api/auth/me answers; the router guard awaits
// the same request for protected and guest-only pages.
void useSession().init();

createApp(App).use(createStoreRouter()).mount("#app");
