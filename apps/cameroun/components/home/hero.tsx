import { Container } from "@annuaire-sante/ui/container";

import { countryConfig } from "@/config/country";

export function HomeHero() {
  return (
    <section className="flex min-h-screen items-center border-t-4 border-country">
      <Container>
        <h1 className="text-3xl font-semibold tracking-tight">
          {countryConfig.siteName}
        </h1>
      </Container>
    </section>
  );
}
