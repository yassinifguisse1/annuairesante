// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: unknown;
    [key: string]: unknown;
  }) => createElement("a", { href, ...props }, children as never),
}));

import {
  PublicCompanyCardView,
  PublicProfessionalCardView,
  type PublicProviderCardCopy,
} from "@/components/public-directory/public-provider-cards";
import type {
  PublicCompanyCard,
  PublicProfessionalCard,
} from "@/domain/public-directory";

const copy: PublicProviderCardCopy = {
  verified: "Verified",
  viewProfile: "View profile",
  physicalLocation: "Physical location",
  serviceAreas: "Service areas",
  services: "Services",
  equipment: "Equipment",
  capabilities: {
    sale: "Sale",
    rental: "Rental",
    delivery: "Delivery",
    installation: "Installation",
    maintenance: "Maintenance",
  },
};

describe("safe public provider cards", () => {
  it("renders only real professional projection fields and escapes provider text", () => {
    const professional: PublicProfessionalCard = {
      slug: "dr-safe",
      displayName: "Dr </script><script>alert(1)</script>",
      headline: "Cardiology & care",
      verified: true,
      primaryProfession: { key: "doctor", slug: "doctor", name: "Doctor" },
      primarySpecialty: null,
      primaryLocationCity: { slug: "rabat", name: "Rabat" },
      serviceAreaCities: [{ slug: "sale", name: "Salé" }],
      services: [
        { key: "consultation", slug: "consultation", name: "Consultation" },
      ],
      profileImage: null,
      openingHours: null,
    };

    const html = renderToStaticMarkup(
      createElement(PublicProfessionalCardView, { professional, copy }),
    );

    expect(html).toContain('href="/professionnel/dr-safe"');
    expect(html).toContain("Verified");
    expect(html).toContain("Rabat");
    expect(html).toContain("Service areas:");
    expect(html).toContain("Salé");
    expect(html).toContain("&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("profileStatus");
    expect(html).not.toContain("verificationStatus");
    expect(html).not.toContain("price");
    expect(html).not.toContain("img");
    // Without a photo the card shows the name's initials (titles ignored).
    expect(html).toContain('data-testid="listing-avatar-placeholder"');
  });

  it("shows only explicit company equipment capabilities", () => {
    const company: PublicCompanyCard = {
      slug: "medical-safe",
      displayName: "Medical Safe",
      headline: null,
      verified: false,
      primaryCategory: { key: "supplier", slug: "supplier", name: "Supplier" },
      primaryLocationCity: null,
      serviceAreaCities: [],
      services: [],
      equipment: [
        {
          key: "oxygen",
          slug: "oxygen",
          name: "Oxygen",
          offersSale: true,
          offersRental: false,
          offersDelivery: true,
          offersInstallation: false,
          offersMaintenance: false,
        },
      ],
      profileImage: null,
      openingHours: null,
    };

    const html = renderToStaticMarkup(
      createElement(PublicCompanyCardView, { company, copy }),
    );

    expect(html).toContain('href="/entreprise/medical-safe"');
    expect(html).toContain("Oxygen");
    expect(html).toContain("Sale");
    expect(html).toContain("Delivery");
    expect(html).not.toContain("Rental");
    expect(html).not.toContain("Installation");
    expect(html).not.toContain("Verified");

    // On one equipment's page, offers on the other items are not claimed for it.
    const bed = {
      ...company.equipment[0]!,
      key: "bed",
      slug: "bed",
      name: "Bed",
      offersSale: false,
      offersRental: true,
    };
    const both = { ...company, equipment: [...company.equipment, bed] };
    const view = (equipmentSlug?: string) =>
      renderToStaticMarkup(
        createElement(PublicCompanyCardView, {
          company: both,
          copy,
          equipmentSlug,
        }),
      );
    expect(view()).toContain("Rental");
    expect(view("oxygen")).not.toContain("Rental");
    expect(view("bed")).toContain("Rental");
    expect(view("bed")).not.toContain("Sale");
  });
});
