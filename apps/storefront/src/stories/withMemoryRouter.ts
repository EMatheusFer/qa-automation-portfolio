import type { Decorator } from "@storybook/vue3-vite";
import { getCurrentInstance } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

/**
 * Storybook decorator for components that render RouterLink (header,
 * auth forms). Installs one shared in-memory router with a catch-all
 * route, so links render and navigate without leaving the story.
 */
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
});
void router.push("/");

const installedApps = new WeakSet<object>();

export const withMemoryRouter: Decorator = (story) => {
  return {
    components: { story },
    setup() {
      const app = getCurrentInstance()?.appContext.app;
      if (app && !installedApps.has(app)) {
        app.use(router);
        installedApps.add(app);
      }
      return {};
    },
    template: "<story />",
  };
};
