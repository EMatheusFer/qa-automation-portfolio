# Design System and Storybook

Status: approved by Matheus on 2026-12-15 (monochrome grayscale, dark mode from day one). Living document: the components listed below are implemented and documented in Storybook.

## Goal

One visual language for the whole store, documented in Storybook and followed by everyone on the team. If a color, font size, spacing or component state is not in this system, it does not go into the product without a design-system change first.

Storybook is free and open source. It will live in the storefront app, run locally and in CI, and its static build can be published with the demo at zero cost.

## Market standards we follow

- **Design tokens as the single source of truth.** Colors, typography, spacing, radius and shadows are named tokens (CSS custom properties). Components never hardcode hex values or random pixel sizes.
- **Semantic tokens over raw colors.** Code uses intent names such as `--color-primary`, `--color-text-muted` and `--color-danger`, so a theme change is a token change, not a hunt through components.
- **WCAG 2.2 AA accessibility.** Normal text at least 4.5:1 contrast, large text and UI components at least 3:1, visible focus, touch targets at least 44x44px, and never color alone to convey meaning.
- **4px spacing base.** Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64.
- **Modular type scale.** Base 16px, sizes 12, 14, 16, 18, 20, 24, 30, 36, 48. Body line-height 1.5, headings 1.2.
- **Monochrome balance.** Neutral gray surfaces dominate; black/white is reserved for primary actions, and semantic color appears only for status.

## Palette: monochrome grayscale, light and dark

The system identity is monochromatic gray. No brand blue, no purple, no gradients. Color in the interface comes from product imagery; the chrome of the store stays black, white and gray. Semantic colors exist only for status (success, warning, error), used sparingly and never as decoration.

Dark mode is a first-class theme from day one, not a phase two. The store respects `prefers-color-scheme`, offers a manual toggle, persists the choice, and every Storybook story and E2E visual check runs in both themes. Themes swap semantic token values; components never change.

| Token                      | Light     | Dark      | Use                               |
| -------------------------- | --------- | --------- | --------------------------------- |
| `--color-background`       | `#FAFAFA` | `#0A0A0A` | Page background                   |
| `--color-surface`          | `#FFFFFF` | `#171717` | Cards and panels                  |
| `--color-surface-elevated` | `#F5F5F5` | `#262626` | Hover and raised areas            |
| `--color-text`             | `#111111` | `#FAFAFA` | Main text                         |
| `--color-text-muted`       | `#525252` | `#A3A3A3` | Secondary text                    |
| `--color-border`           | `#D4D4D4` | `#2E2E2E` | Decorative borders and dividers   |
| `--color-border-strong`    | `#767676` | `#8A8A8A` | Control borders (at least 3:1)    |
| `--color-primary`          | `#111111` | `#FAFAFA` | Primary actions                   |
| `--color-primary-hover`    | `#262626` | `#E5E5E5` | Primary hover                     |
| `--color-on-primary`       | `#FFFFFF` | `#111111` | Text on primary                   |
| `--color-success`          | `#15803D` | `#4ADE80` | Success and in-stock, sparingly   |
| `--color-warning`          | `#B45309` | `#FBBF24` | Warnings and low stock, sparingly |
| `--color-danger`           | `#B91C1C` | `#F87171` | Errors and destructive actions    |
| `--color-on-danger`        | `#FFFFFF` | `#111111` | Text on danger                    |

## Typography

- **IBM Plex Sans** for everything in the UI. Free and open source, professional and editorial, full PT/EN character support, and deliberately away from the generic AI-product look.
- **IBM Plex Mono** only for code, IDs, prices in technical contexts and reports.
- Weights: 400 body, 500 labels, 600 headings and buttons, 700 display.
- No more than two font families in the product.

## Anti-generic rules

We deliberately avoid the visual clichés of AI-generated interfaces:

- No gradients, glassmorphism, glow effects or blurred color blobs.
- No purple/blue "AI" palette and no rainbow accents.
- No emoji as UI icons; one consistent line-icon set.
- Flat surfaces with 1px borders, small radius (6-8px), minimal shadows.
- Editorial layout: strong grid, real product imagery, honest density. No generic hero with floating cards.
- Motion is subtle and functional, and respects `prefers-reduced-motion`.

## Foundations in Storybook

1. **Colors**: primitive palette, semantic tokens and contrast pairs.
2. **Typography**: scale, weights and line heights with real PT/EN text.
3. **Spacing**: the 4px scale and layout grid.
4. **Radius and shadows**: elevation levels.
5. **Icons**: one icon set, consistent stroke, never emoji as UI icon.

## Components in Storybook

Available now: BaseButton, BaseLinkButton (link styled as a button for navigation actions, same variants/hover/44px target), UserMenu (initials avatar trigger, APG menu-button pattern, theme/language as menuitemradio), CartLink (SVG icon, count badge, count in the accessible name, `aria-current` on the cart page), BaseInput (with an inline action slot, blur event for touched-field validation), BaseTextarea (multi-line sibling of BaseInput for admin descriptions), PasswordInput (show/hide toggle), BaseCheckbox, BaseSelect (native select with a visible label, autocomplete and required support), FormAlert, BaseBadge, ProductCard (extended media+name link target, badge only for low/out of stock, out-of-stock button label, adding state, rating as x/5), ProductDetail, QuantitySelector (text input with numeric mode — no spinners — cart zero-removes, stock-ceiling hint, pending state), ThemeToggle, AppHeader (compact mobile header, reduced checkout header, `aria-current` on Catalog/Admin/Cart), AppBreadcrumb, BasePagination (labelled nav, `aria-current`, 44px targets), EmptyState (primary CTA), CatalogSkeleton (grid and product-detail shapes), CatalogFilters (search, category, sort and price range; mobile-collapsible with active count, removable active-filter chips, Apply filters next to the price fields), AddToCartFeedback (visible add confirmation with View cart/Checkout, announced via live region, error as alert), CartItemRow (available plus out-of-stock/insufficient-stock/not-found states: state-specific badge text, dashed border and recessed media so meaning is never color alone, explanation associated via `aria-describedby`, unavailable line total shown as not included, EN/PT-BR and dark stories), CartSummary (available/unavailable split count, free-shipping progress toward US$75, unavailable-items warning with count and action, checkout blocked and described by the warning), CheckoutForm (blur validation, card/expiry masks, error summary with field links, total in the place-order CTA, fields locked while submitting), OrderSummary (mobile-collapsible with total in the header, sticky on desktop), OrderDetails, AdminProductForm (textareas, slug-change warning, Cancel locked while saving), plus the auth form components (AuthLayout, LoginForm, RegisterForm, ForgotPasswordForm, ResetPasswordForm) with their error/lockout/submitting states, and the Foundations page (colors with hex values, contrast pairs, typography, spacing, radius, shadows and icons).

Planned as the store grows: Radio, Price, Rating, Footer, Modal, Toast and CheckoutSteps. Each one enters Storybook in the same PR that creates it.

Every component story must show: default, hover, focus, active, disabled, loading, error and empty states where they apply, in English and Portuguese, at mobile and desktop widths. The free `@storybook/addon-a11y` adds an axe-core panel for manual accessibility checks on each story; today a violation only shows in that panel and does not fail CI. Automated a11y checks in CI via `@storybook/addon-vitest` are planned with the E2E suites. Pseudo-state stories (hover/focus/active) use `storybook-addon-pseudo-states`.

## Rules for everyone

1. Use tokens. Hardcoded color or spacing in a component fails Code Review.
2. Every interactive element has a stable, unique `data-testid` and an accessible name that contains its visible text. One unique testid per element instance, never repeated on the same screen. List items include the entity id or a slug of the item name (for example `add-to-cart-prod_headphones`, `remove-item-aurora-headphones`); generic defaults that repeat in a grid fail Code Review.
3. No hardcoded user-facing text: everything goes through i18n (EN primary, PT-BR second).
4. New component or variant enters Storybook in the same PR that creates it.
5. Accessibility is not a phase: contrast, focus and keyboard support are acceptance criteria.
6. Light and dark themes ship together. A component that only works in one theme is not done.
7. Every interactive element is at least 44x44px in every size variant, and control borders use `--color-border-strong` (at least 3:1).

## Implementation plan

1. Branch `feat/design-system-storybook`.
2. Diego adds tokens, base components and Storybook for Vue 3 + Vite.
3. Camila and Thiago add E2E checks for the key component states and accessibility basics.
4. Bruno reviews against this document.
5. Lucas writes the PR report in Portuguese explaining every decision.
6. Matheus approves the merge.
