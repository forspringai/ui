// The classes shell() puts on <body> for the page's state. They are not components: forspring-ui-check overrides does not
// read a rule that names one in an ancestor (`.has-menu .wrap { max-width }`) as reaching into a component (D-85).
// Exported from html.ts; the check imports it from here so it loads no page helpers.
export const BODY_CLASS = { menu: "has-menu", navInBar: "nav-in-bar" } as const;
export const BODY_CLASSES: readonly string[] = Object.values(BODY_CLASS);
