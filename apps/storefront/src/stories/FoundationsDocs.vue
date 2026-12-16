<script setup lang="ts">
// Hex values mirror src/styles/tokens.css. If a token changes, update both
// this table and docs/design-system.md in the same PR.
const colors = [
  ["Background", "--color-background", "#FAFAFA", "#0A0A0A"],
  ["Surface", "--color-surface", "#FFFFFF", "#171717"],
  ["Surface elevated", "--color-surface-elevated", "#F5F5F5", "#262626"],
  ["Text", "--color-text", "#111111", "#FAFAFA"],
  ["Text muted", "--color-text-muted", "#525252", "#A3A3A3"],
  ["Border (decorative)", "--color-border", "#D4D4D4", "#2E2E2E"],
  ["Border strong (controls)", "--color-border-strong", "#767676", "#8A8A8A"],
  ["Primary", "--color-primary", "#111111", "#FAFAFA"],
  ["Primary hover", "--color-primary-hover", "#262626", "#E5E5E5"],
  ["On primary", "--color-on-primary", "#FFFFFF", "#111111"],
  ["Success", "--color-success", "#15803D", "#4ADE80"],
  ["Warning", "--color-warning", "#B45309", "#FBBF24"],
  ["Danger", "--color-danger", "#B91C1C", "#F87171"],
  ["On danger", "--color-on-danger", "#FFFFFF", "#111111"],
] as const;

// Measured contrast ratios (WCAG 2.2 AA: text >= 4.5:1, UI components >= 3:1).
const contrastPairs = [
  ["Text on background", "18.09:1", "18.97:1"],
  ["Muted text on background", "7.49:1", "7.85:1"],
  ["On primary on primary", "18.88:1", "18.09:1"],
  ["Success badge on elevated surface", "4.60:1", "8.68:1"],
  ["Warning badge on elevated surface", "4.61:1", "9.07:1"],
  ["Danger badge on elevated surface", "5.93:1", "5.47:1"],
  ["On danger on danger", "6.47:1", "6.83:1"],
  ["Border strong on surface (UI, >= 3:1)", "4.54:1", "5.19:1"],
] as const;

const typeScale = [
  ["Display / 48", "--text-5xl", 700],
  ["Heading 1 / 36", "--text-4xl", 700],
  ["Heading 2 / 30", "--text-3xl", 600],
  ["Heading 3 / 24", "--text-2xl", 600],
  ["Heading 4 / 20", "--text-xl", 600],
  ["Lead / 18", "--text-lg", 400],
  ["Body / 16", "--text-base", 400],
  ["Small / 14", "--text-sm", 400],
  ["Caption / 12", "--text-xs", 500],
] as const;

const spacing = [
  [1, "4px"],
  [2, "8px"],
  [3, "12px"],
  [4, "16px"],
  [6, "24px"],
  [8, "32px"],
  [12, "48px"],
  [16, "64px"],
] as const;

const radius = [
  ["Small / 6px", "--radius-sm"],
  ["Medium / 8px", "--radius-md"],
  ["Large / 8px (max for surfaces)", "--radius-lg"],
  ["Full / pill (avatars, spinner)", "--radius-full"],
] as const;

const shadows = [
  ["Small", "--shadow-sm"],
  ["Medium", "--shadow-md"],
] as const;

// One line-icon set: 24px grid, 1.8 stroke, round caps. Never emoji as UI icons.
const icons = [
  [
    "Sun (light theme)",
    "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  ],
  ["Moon (dark theme)", "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"],
  ["Search", "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z M21 21l-4.3-4.3"],
  [
    "Cart",
    "M3 3h2l2.4 12.4a1 1 0 0 0 1 .6h9.9a1 1 0 0 0 1-.8L21 7H6 M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z M18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  ],
  ["Star (rating)", "M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.8Z"],
  ["Check", "M4 12.5l5 5L20 6.5"],
] as const;
</script>

<template>
  <article class="foundations">
    <h1>Foundations</h1>
    <p>
      Monochrome grayscale identity, light and dark themes, IBM Plex Sans and Mono. Identidade
      monocromática em cinza, temas claro e escuro. Use the Theme toolbar above to switch, and the
      viewport toolbar for mobile and desktop widths.
    </p>

    <h2>Colors</h2>
    <div class="foundations__swatches">
      <div v-for="[label, token, light, dark] in colors" :key="token" class="foundations__swatch">
        <span class="foundations__chip" :style="{ background: `var(${token})` }" />
        <strong>{{ label }}</strong>
        <code>{{ token }}</code>
        <code>light {{ light }} · dark {{ dark }}</code>
      </div>
    </div>

    <h2>Contrast pairs (WCAG 2.2 AA)</h2>
    <table class="foundations__table">
      <thead>
        <tr>
          <th>Pair</th>
          <th>Light</th>
          <th>Dark</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="[pair, light, dark] in contrastPairs" :key="pair">
          <td>{{ pair }}</td>
          <td>
            <code>{{ light }}</code>
          </td>
          <td>
            <code>{{ dark }}</code>
          </td>
        </tr>
      </tbody>
    </table>
    <p>
      <code>--color-border</code> is decorative only. Interactive controls use
      <code>--color-border-strong</code>, which passes 3:1 against surface and background in both
      themes.
    </p>

    <h2>Typography</h2>
    <div v-for="[label, token, weight] in typeScale" :key="token" class="foundations__type">
      <span :style="{ fontSize: `var(${token})`, fontWeight: weight }"
        >Quality, tested end to end</span
      >
      <code>{{ label }} · {{ token }} · weight {{ weight }}</code>
    </div>
    <p>
      IBM Plex Sans for UI (400/500/600/700), IBM Plex Mono for code and IDs. Body line-height
      <code>--leading-body</code> 1.5, headings <code>--leading-heading</code> 1.2. Only the latin
      and latin-ext subsets ship, covering English and PT-BR: "Automação de testes, coração, ação".
    </p>
    <p class="foundations__mono">
      IBM Plex Mono · prod_headphones · $129.99 · seed / purge / reset
    </p>

    <h2>Spacing</h2>
    <div v-for="[step, px] in spacing" :key="step" class="foundations__space">
      <span class="foundations__bar" :style="{ width: `var(--space-${step})` }" />
      <code>--space-{{ step }} · {{ px }}</code>
    </div>
    <p>
      Layout tokens: <code>--container-max</code> 75rem, <code>--touch-target-min</code> 2.75rem
      (44px minimum for every interactive element, in every size).
    </p>

    <h2>Radius and shadows</h2>
    <div class="foundations__swatches">
      <div v-for="[label, token] in radius" :key="token" class="foundations__swatch">
        <span
          class="foundations__chip foundations__chip--radius"
          :style="{ borderRadius: `var(${token})` }"
        />
        <strong>{{ label }}</strong>
        <code>{{ token }}</code>
      </div>
      <div v-for="[label, token] in shadows" :key="token" class="foundations__swatch">
        <span class="foundations__chip" :style="{ boxShadow: `var(${token})` }" />
        <strong>Shadow {{ label }}</strong>
        <code>{{ token }}</code>
      </div>
    </div>
    <p>
      Flat surfaces, 1px borders, radius between 6px and 8px, minimal shadows. No gradients, glass
      or glow.
    </p>

    <h2>Icons</h2>
    <div class="foundations__icons">
      <figure v-for="[label, path] in icons" :key="label">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path :d="path" />
        </svg>
        <figcaption>{{ label }}</figcaption>
      </figure>
    </div>
    <p>
      One line-icon set on a 24px grid with 1.8 stroke. Icons are decorative next to text labels;
      never emoji as UI icons.
    </p>

    <h2>Rules</h2>
    <ul>
      <li>Tokens only. No hardcoded hex values or random spacing in components or stories.</li>
      <li>No gradients, glass, glow, AI purple/blue, or emoji as UI icons.</li>
      <li>WCAG 2.2 AA contrast, visible focus, 44px minimum touch targets in every size.</li>
      <li>
        Every interactive element has a stable, unique <code>data-testid</code> (repeated items
        include the entity id, e.g. <code>add-to-cart-prod_headphones</code>) and an accessible name
        that contains its visible text.
      </li>
      <li>Light and dark themes ship together, in English and Portuguese, mobile and desktop.</li>
    </ul>
  </article>
</template>

<style scoped>
.foundations {
  max-width: 56rem;
}
.foundations h1 {
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  margin: 0 0 var(--space-3);
}
.foundations h2 {
  font-size: var(--text-2xl);
  margin: var(--space-8) 0 var(--space-4);
}
.foundations p,
.foundations li {
  color: var(--color-text-muted);
}
.foundations code {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
.foundations__swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
  gap: var(--space-3);
}
.foundations__swatch {
  display: grid;
  gap: var(--space-1);
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}
.foundations__chip {
  height: 2.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
}
.foundations__chip--radius {
  background: var(--color-surface-elevated);
  border-color: var(--color-border-strong);
}
.foundations__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
}
.foundations__table th,
.foundations__table td {
  text-align: left;
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}
.foundations__table th {
  color: var(--color-text);
}
.foundations__table td {
  color: var(--color-text-muted);
}
.foundations__type {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
}
.foundations__mono {
  font-family: var(--font-mono);
}
.foundations__space {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin: var(--space-2) 0;
}
.foundations__bar {
  height: 1rem;
  background: var(--color-primary);
}
.foundations__icons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-6);
}
.foundations__icons figure {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  margin: 0;
  color: var(--color-text);
}
.foundations__icons figcaption {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
</style>
