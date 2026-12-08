import { useLingui } from "@lingui/react";
import HowItWorks from "./how-it-works.mdx";
import HowItWorksRu from "./how-it-works.ru.mdx";

export function CatixHowItWorks() {
  const { i18n } = useLingui();
  return (
    <div className="prose mx-auto px-4 py-4 lg:py-16">
      {i18n.locale === "ru" ? <HowItWorksRu /> : <HowItWorks />}
    </div>
  );
}
