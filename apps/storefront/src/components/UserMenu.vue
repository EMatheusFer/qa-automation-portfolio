<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from "vue";
import { RouterLink } from "vue-router";
import type { AuthUser } from "../auth/authApi";
import type { Theme } from "../composables/useTheme";
import { messages, type Locale } from "../i18n/messages";
import { firstName, nextMenuIndex, userInitials } from "./userMenuLogic";

/**
 * Signed-in header entry: greeting + initials avatar (no external
 * photo) as the only trigger of the account menu. The menu follows the
 * APG menu-button pattern: aria-haspopup/expanded/controls on the
 * trigger, role=menu with menuitem links/actions and menuitemradio
 * theme/language choices (aria-checked, the menu stays open so both
 * can be adjusted), ArrowUp/ArrowDown with wrap-around, Home/End,
 * Escape closes and returns focus to the trigger, Tab/Shift+Tab close
 * and move to the next/previous focusable element around the trigger,
 * and pointer-down or focus leaving the component closes it.
 *
 * Focus is never dropped to <body> while the menu is open: pressing
 * the panel's non-interactive identity area keeps focus where it was,
 * signing out uses aria-disabled instead of disabled (a disabled
 * focused button loses focus), and Escape/arrows keep working through
 * a document listener even if focus somehow ends up outside. The
 * panel is clamped inside the viewport on open/resize, so a wrapped
 * mobile header (375px) or a long name cannot push it off-screen.
 * Theme and language live here for signed-in users; visitors keep the
 * discreet header controls instead (see AppHeader). Presentational:
 * the shell owns session/theme/locale and receives events.
 */
const props = withDefaults(
  defineProps<{
    locale: Locale;
    theme: Theme;
    user: AuthUser;
    signingOut?: boolean;
    /** Storybook/test affordance: render with the menu already open. */
    initiallyOpen?: boolean;
  }>(),
  { signingOut: false, initiallyOpen: false },
);
const emit = defineEmits<{
  "set-theme": [theme: Theme];
  "set-locale": [locale: Locale];
  "sign-out": [];
}>();

const copy = computed(() => messages[props.locale]);
const greeting = computed(() => copy.value.header.greeting(firstName(props.user.name)));
const initials = computed(() => userInitials(props.user.name, props.user.email));
const triggerLabel = computed(() => `${greeting.value} — ${copy.value.header.accountMenu}`);

const open = ref(props.initiallyOpen);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const panelStyle = ref<Record<string, string>>({});
const menuId = useId();
const triggerId = useId();

const VIEWPORT_MARGIN_PX = 16;

function menuItems(): HTMLElement[] {
  if (!root.value) return [];
  return [...root.value.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]')];
}

/**
 * Anchor the panel to the trigger's right edge, clamped so it always
 * stays inside the viewport with a margin. Without this, a trigger
 * wrapped to the left of a 375px header pushed the 17rem panel past
 * the left edge. Width also shrinks below 17rem on narrow screens.
 */
function positionPanel() {
  if (!root.value) return;
  const viewportWidth = Math.min(
    window.innerWidth,
    document.documentElement.clientWidth || window.innerWidth,
  );
  const remPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const panelWidth = Math.min(17 * remPx, Math.max(0, viewportWidth - VIEWPORT_MARGIN_PX * 2));
  const rootRect = root.value.getBoundingClientRect();
  const desiredLeft = rootRect.right - panelWidth;
  const clampedLeft = Math.min(
    Math.max(VIEWPORT_MARGIN_PX, desiredLeft),
    Math.max(VIEWPORT_MARGIN_PX, viewportWidth - VIEWPORT_MARGIN_PX - panelWidth),
  );
  panelStyle.value = {
    left: `${clampedLeft - rootRect.left}px`,
    right: "auto",
    width: `${panelWidth}px`,
  };
}

async function openMenu(focus: "first" | "last" | "none") {
  // Position before rendering the panel so it never flashes outside
  // the viewport; the panel is absolute, so opening shifts nothing.
  positionPanel();
  open.value = true;
  await nextTick();
  if (focus === "none") return;
  const items = menuItems();
  (focus === "first" ? items[0] : items[items.length - 1])?.focus();
}

function closeMenu(refocusTrigger = false) {
  open.value = false;
  if (refocusTrigger) trigger.value?.focus();
}

function onTriggerClick() {
  if (open.value) closeMenu();
  else void openMenu("first");
}

/** Focusable elements in tab order, for a predictable Tab destination. */
function tabbableElements(): HTMLElement[] {
  const selector =
    "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), " +
    'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const elements = [...document.querySelectorAll<HTMLElement>(selector)].filter((element) => {
    // Menu items carry tabindex="-1": reachable by arrows, not by Tab.
    if (element.tabIndex < 0) return false;
    if (element.getAttribute("aria-hidden") === "true") return false;
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  });
  // Tab order: positive tabindex first (ascending), then DOM order.
  return elements
    .map((element, index) => ({ element, index }))
    .sort((a, b) => {
      const aPositive = a.element.tabIndex > 0;
      const bPositive = b.element.tabIndex > 0;
      if (aPositive && bPositive) return a.element.tabIndex - b.element.tabIndex;
      if (aPositive) return -1;
      if (bPositive) return 1;
      return a.index - b.index;
    })
    .map(({ element }) => element);
}

function closeAndMoveFocus(direction: 1 | -1) {
  const tabbables = tabbableElements();
  const triggerIndex = trigger.value ? tabbables.indexOf(trigger.value) : -1;
  const destination = triggerIndex >= 0 ? tabbables[triggerIndex + direction] : undefined;
  closeMenu();
  // Predictable destination: next/previous focusable around the
  // trigger; at the document edge, stay on the trigger instead of
  // dropping focus to <body>.
  (destination ?? trigger.value)?.focus();
}

function onMenuKeydown(event: KeyboardEvent) {
  if (!open.value) return false;
  if (event.key === "Escape") {
    event.preventDefault();
    closeMenu(true);
    return true;
  }
  if (event.key === "Tab") {
    event.preventDefault();
    closeAndMoveFocus(event.shiftKey ? -1 : 1);
    return true;
  }
  const items = menuItems();
  const current = items.indexOf(document.activeElement as HTMLElement);
  const next = nextMenuIndex(current, event.key, items.length);
  if (next !== null) {
    event.preventDefault();
    items[next]?.focus();
    return true;
  }
  if ((event.key === "Enter" || event.key === " ") && current >= 0) {
    // Activate the focused item (also gives links Space activation,
    // per the APG menu pattern); preventDefault stops the native
    // button/link activation from firing a second click.
    event.preventDefault();
    items[current]?.click();
    return true;
  }
  return false;
}

function onRootKeydown(event: KeyboardEvent) {
  const onTrigger = trigger.value !== null && event.target === trigger.value;
  if (onTrigger) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      void openMenu("first");
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      void openMenu("last");
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      // Explicit activation (preventDefault cancels the native click,
      // so the menu toggles exactly once) keeps keyboard behavior
      // identical in browsers and DOM tests.
      event.preventDefault();
      if (open.value) closeMenu(true);
      else void openMenu("first");
      return;
    }
  }
  onMenuKeydown(event);
}

function onRootKeyup(event: KeyboardEvent) {
  // Space activation is handled on keydown; canceling keyup stops the
  // browser from also firing its native click (double toggle/emit).
  if (event.key !== " ") return;
  const target = event.target as HTMLElement;
  if (target === trigger.value || target.closest('[role="menuitem"], [role="menuitemradio"]')) {
    event.preventDefault();
  }
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (!open.value || event.defaultPrevented) return;
  if (root.value?.contains(event.target as Node)) return; // root handler owns it
  // Escape always closes. Arrows/Tab are only taken over when focus
  // was lost to <body>; focus in another control keeps its keys.
  const focusLost =
    document.activeElement === document.body || document.activeElement === document.documentElement;
  if (event.key === "Escape" || focusLost) onMenuKeydown(event);
}

function onDocumentPointerDown(event: PointerEvent) {
  if (open.value && root.value && !root.value.contains(event.target as Node)) closeMenu();
}

function onPanelPointerDown(event: PointerEvent) {
  // Pressing the identity area, a group label or a separator must not
  // move focus to <body> (which would strand keyboard users: Escape
  // would no longer reach the menu). Interactive items keep native
  // focus behavior.
  const target = event.target as HTMLElement;
  if (!target.closest('[role="menuitem"], [role="menuitemradio"]')) event.preventDefault();
}

function onFocusOut(event: FocusEvent) {
  // Only a real outside target closes: a null relatedTarget (press on
  // a non-focusable area) is handled by onPanelPointerDown instead.
  const next = event.relatedTarget as Node | null;
  if (open.value && next && root.value && !root.value.contains(next)) closeMenu();
}

function onSignOut() {
  if (props.signingOut) return;
  // The menu stays open while signing out so the aria-disabled
  // "Signing out…" state is visible and focus stays on the item;
  // success unmounts it (AppHeader then focuses Sign in), failure
  // leaves it open next to the header error alert for a retry.
  emit("sign-out");
}

function onResize() {
  if (open.value) positionPanel();
}

onMounted(() => {
  document.addEventListener("pointerdown", onDocumentPointerDown);
  document.addEventListener("keydown", onDocumentKeydown);
  window.addEventListener("resize", onResize);
  if (open.value) positionPanel();
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocumentPointerDown);
  document.removeEventListener("keydown", onDocumentKeydown);
  window.removeEventListener("resize", onResize);
});
</script>

<template>
  <div
    ref="root"
    class="user-menu"
    @keydown="onRootKeydown"
    @keyup="onRootKeyup"
    @focusout="onFocusOut"
  >
    <button
      :id="triggerId"
      ref="trigger"
      type="button"
      class="user-menu__trigger"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="menuId"
      :aria-label="triggerLabel"
      data-testid="header-user-menu-button"
      @click="onTriggerClick"
    >
      <span class="user-menu__avatar" data-testid="header-user-avatar" aria-hidden="true">
        {{ initials }}
      </span>
      <span class="user-menu__greeting" data-testid="header-greeting">{{ greeting }}</span>
      <svg
        class="user-menu__chevron"
        :class="{ 'user-menu__chevron--open': open }"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <div
      v-if="open"
      class="user-menu__panel"
      data-testid="header-user-menu"
      :style="panelStyle"
      @pointerdown="onPanelPointerDown"
    >
      <div class="user-menu__identity">
        <span class="user-menu__avatar user-menu__avatar--large" aria-hidden="true">
          {{ initials }}
        </span>
        <span class="user-menu__identity-text">
          <span class="user-menu__name" data-testid="user-menu-name">{{ user.name }}</span>
          <span class="user-menu__email" data-testid="user-menu-email">{{ user.email }}</span>
        </span>
      </div>

      <div :id="menuId" role="menu" :aria-label="copy.header.accountMenu">
        <RouterLink
          class="user-menu__item"
          role="menuitem"
          tabindex="-1"
          to="/account"
          data-testid="user-menu-my-account"
          @click="closeMenu()"
        >
          {{ copy.header.myAccount }}
        </RouterLink>
        <RouterLink
          class="user-menu__item"
          role="menuitem"
          tabindex="-1"
          :to="{ path: '/account', hash: '#orders' }"
          data-testid="user-menu-my-orders"
          @click="closeMenu()"
        >
          {{ copy.header.myOrders }}
        </RouterLink>

        <div class="user-menu__separator" role="separator" />

        <div role="group" :aria-label="copy.header.theme">
          <p class="user-menu__group-label" aria-hidden="true">{{ copy.header.theme }}</p>
          <button
            type="button"
            class="user-menu__item"
            role="menuitemradio"
            tabindex="-1"
            :aria-checked="theme === 'light'"
            data-testid="user-menu-theme-light"
            @click="emit('set-theme', 'light')"
          >
            <span class="user-menu__check" aria-hidden="true">
              <svg
                v-if="theme === 'light'"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            {{ copy.header.themeLight }}
          </button>
          <button
            type="button"
            class="user-menu__item"
            role="menuitemradio"
            tabindex="-1"
            :aria-checked="theme === 'dark'"
            data-testid="user-menu-theme-dark"
            @click="emit('set-theme', 'dark')"
          >
            <span class="user-menu__check" aria-hidden="true">
              <svg
                v-if="theme === 'dark'"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            {{ copy.header.themeDark }}
          </button>
        </div>

        <div class="user-menu__separator" role="separator" />

        <div role="group" :aria-label="copy.app.language">
          <p class="user-menu__group-label" aria-hidden="true">{{ copy.app.language }}</p>
          <button
            type="button"
            class="user-menu__item"
            role="menuitemradio"
            tabindex="-1"
            :aria-checked="locale === 'en'"
            data-testid="user-menu-locale-en"
            @click="emit('set-locale', 'en')"
          >
            <span class="user-menu__check" aria-hidden="true">
              <svg
                v-if="locale === 'en'"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            {{ copy.header.english }} (EN)
          </button>
          <button
            type="button"
            class="user-menu__item"
            role="menuitemradio"
            tabindex="-1"
            :aria-checked="locale === 'pt-BR'"
            data-testid="user-menu-locale-pt"
            @click="emit('set-locale', 'pt-BR')"
          >
            <span class="user-menu__check" aria-hidden="true">
              <svg
                v-if="locale === 'pt-BR'"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            {{ copy.header.portuguese }} (PT)
          </button>
        </div>

        <div class="user-menu__separator" role="separator" />

        <button
          type="button"
          class="user-menu__item"
          role="menuitem"
          tabindex="-1"
          :aria-disabled="signingOut || undefined"
          data-testid="user-menu-sign-out"
          @click="onSignOut"
        >
          {{ signingOut ? copy.header.signingOut : copy.header.signOut }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.user-menu {
  position: relative;
}
.user-menu__trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  min-width: var(--touch-target-min);
  padding: var(--space-1) var(--space-3) var(--space-1) var(--space-1);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.user-menu__trigger:hover {
  background: var(--color-surface-elevated);
}
.user-menu__trigger:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.user-menu__avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: var(--radius-full);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--text-xs);
  font-weight: 700;
  letter-spacing: 0.02em;
}
.user-menu__avatar--large {
  width: 2.5rem;
  height: 2.5rem;
  font-size: var(--text-sm);
}
.user-menu__greeting {
  min-width: 0;
  max-width: 10rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-menu__chevron {
  flex: none;
  transition: transform 120ms ease;
}
.user-menu__chevron--open {
  transform: rotate(180deg);
}
@media (max-width: 40rem) {
  .user-menu__trigger {
    max-width: calc(100vw - var(--space-8));
  }
  .user-menu__greeting {
    max-width: 6.5rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  .user-menu__chevron {
    transition: none;
  }
}
.user-menu__panel {
  position: absolute;
  top: calc(100% + var(--space-2));
  right: 0;
  z-index: 20;
  width: min(17rem, calc(100vw - var(--space-8)));
  max-height: calc(100dvh - var(--space-8));
  overflow-y: auto;
  padding: var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: var(--shadow-md);
}
.user-menu__identity {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border);
  margin-bottom: var(--space-2);
}
.user-menu__identity-text {
  display: grid;
  min-width: 0;
}
.user-menu__name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-menu__email {
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-menu__item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  box-sizing: border-box;
}
.user-menu__item:hover {
  background: var(--color-surface-elevated);
}
.user-menu__item:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
  background: var(--color-surface-elevated);
}
.user-menu__item[aria-disabled="true"] {
  color: var(--color-text-muted);
  cursor: not-allowed;
}
.user-menu__check {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
}
.user-menu__separator {
  height: 1px;
  margin: var(--space-2) var(--space-3);
  background: var(--color-border);
}
.user-menu__group-label {
  margin: 0;
  padding: var(--space-2) var(--space-3) 0;
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
</style>
