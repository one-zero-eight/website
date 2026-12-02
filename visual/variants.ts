export const viewports = {
  desktop: { width: 1440, height: 900, isMobile: false },
  tablet: { width: 834, height: 1112, isMobile: true },
  mobile: { width: 390, height: 844, isMobile: true },
} as const;
export const themes = ["light", "dark"] as const;
export const locales = ["en", "ru"] as const;

export type ViewportName = keyof typeof viewports;
export type Theme = (typeof themes)[number];
export type Locale = (typeof locales)[number];

export type Variant = {
  id: string;
  viewport: ViewportName;
  theme: Theme;
  locale: Locale;
};

export const variants: Variant[] = (
  Object.keys(viewports) as ViewportName[]
).flatMap((viewport) =>
  themes.flatMap((theme) =>
    locales.map((locale) => ({
      id: `${viewport}-${theme}-${locale}`,
      viewport,
      theme,
      locale,
    })),
  ),
);

/** Restricts the variants a scenario is shot in. Omitted axes mean "all". */
export type VariantFilter = {
  viewports?: ViewportName[];
  themes?: Theme[];
  locales?: Locale[];
};

export function matchesVariant(
  filter: VariantFilter | undefined,
  variant: Variant,
) {
  if (!filter) return true;
  return (
    (!filter.viewports || filter.viewports.includes(variant.viewport)) &&
    (!filter.themes || filter.themes.includes(variant.theme)) &&
    (!filter.locales || filter.locales.includes(variant.locale))
  );
}

export function getVariant(id: string) {
  const variant = variants.find((item) => item.id === id);
  if (!variant) throw new Error(`Unknown variant: ${id}`);
  return variant;
}
