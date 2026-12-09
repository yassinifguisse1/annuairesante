import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  buildDataAwareProfileDescription,
  hasCompanyPublicContact,
  hasProfessionalPublicContact,
} from "./profile-description.ts";

type ProfileCopy = {
  description: string;
  descriptionDetails: {
    withFeatures: string;
    withoutFeatures: string;
    services: string;
    serviceAreas?: string;
    medicalEquipment?: string;
    contactInformation: string;
  };
};

type Catalog = {
  seo: {
    professional: ProfileCopy;
    company: ProfileCopy;
  };
};

const catalogs = Object.fromEntries(
  (["en", "fr", "ar"] as const).map((locale) => [
    locale,
    JSON.parse(
      readFileSync(
        new URL(`../messages/${locale}.json`, import.meta.url),
        "utf8",
      ),
    ) as Catalog,
  ]),
) as Record<"en" | "fr" | "ar", Catalog>;

function profileDescription(
  locale: "en" | "fr" | "ar",
  kind: "professional" | "company",
  availability: {
    services: boolean;
    serviceAreas?: boolean;
    equipment?: boolean;
    contact: boolean;
  },
) {
  const copy = catalogs[locale].seo[kind];
  const values =
    kind === "professional"
      ? { name: "QA Nurse Step 9", profession: "Nurse", city: "Agadir" }
      : {
          name: "QA Medical Public Step 9",
          category: "Medical Equipment",
          city: "Agadir",
        };

  return buildDataAwareProfileDescription({
    locale,
    template: copy.description,
    values,
    details: copy.descriptionDetails,
    features: [
      {
        available: availability.services,
        label: copy.descriptionDetails.services,
      },
      ...(kind === "professional"
        ? [
            {
              available: availability.serviceAreas ?? false,
              label: copy.descriptionDetails.serviceAreas!,
            },
          ]
        : [
            {
              available: availability.equipment ?? false,
              label: copy.descriptionDetails.medicalEquipment!,
            },
          ]),
      {
        available: availability.contact,
        label: copy.descriptionDetails.contactInformation,
      },
    ],
  });
}

describe("localized profile metadata descriptions", () => {
  it("uses medical-equipment terminology instead of ecommerce products", () => {
    const english = profileDescription("en", "company", {
      services: true,
      equipment: true,
      contact: true,
    });
    const french = profileDescription("fr", "company", {
      services: true,
      equipment: true,
      contact: true,
    });
    const arabic = profileDescription("ar", "company", {
      services: true,
      equipment: true,
      contact: true,
    });

    assert.match(english, /medical equipment/);
    assert.match(french, /matériel médical/);
    assert.match(arabic, /التجهيزات الطبية/);
    assert.doesNotMatch(english, /products?/i);
    assert.doesNotMatch(french, /produits?/i);
    assert.doesNotMatch(arabic, /المنتجات/);
  });

  it("adds contact wording only when the safe public projection has a contact", () => {
    const withContact = profileDescription("en", "company", {
      services: true,
      equipment: true,
      contact: true,
    });
    const withoutContact = profileDescription("en", "company", {
      services: true,
      equipment: true,
      contact: false,
    });

    assert.match(withContact, /contact information/);
    assert.doesNotMatch(withoutContact, /contact information/);
  });

  it("applies the same public-contact rule to Professional descriptions", () => {
    const withContact = profileDescription("fr", "professional", {
      services: true,
      serviceAreas: true,
      contact: true,
    });
    const withoutContact = profileDescription("fr", "professional", {
      services: true,
      serviceAreas: true,
      contact: false,
    });

    assert.match(withContact, /informations de contact/);
    assert.doesNotMatch(withoutContact, /informations de contact/);
  });

  it("does not let private contact-shaped data trigger public wording", () => {
    const professional = {
      contactMethods: [],
      privateContactMethods: [{ type: "email", value: "private@example.test" }],
    };
    const company = {
      contactMethods: [],
      branches: [{ contactMethods: [] }],
      privateContactMethods: [{ type: "phone", value: "+212600000000" }],
    };

    assert.equal(hasProfessionalPublicContact(professional), false);
    assert.equal(hasCompanyPublicContact(company), false);
    assert.equal(
      hasCompanyPublicContact({
        contactMethods: [],
        branches: [{ contactMethods: [{ type: "phone" }] }],
      }),
      true,
    );
  });

  it("handles sparse and empty Company data without inventing features", () => {
    assert.equal(
      profileDescription("en", "company", {
        services: false,
        equipment: true,
        contact: false,
      }),
      "QA Medical Public Step 9 in Agadir — Medical Equipment. View medical equipment on Annuaire Santé Morocco.",
    );
    const empty = profileDescription("ar", "company", {
      services: false,
      equipment: false,
      contact: false,
    });
    assert.match(empty, /ملف المؤسسة الصحية/);
    assert.doesNotMatch(
      empty,
      /الخدمات|التجهيزات الطبية|معلومات التواصل|تقييم|سعر/,
    );
  });

  it("does not add ratings, prices, reviews, or credentials", () => {
    const descriptions = (["en", "fr", "ar"] as const).map((locale) =>
      profileDescription(locale, "professional", {
        services: true,
        serviceAreas: true,
        contact: false,
      }),
    );
    const serialized = descriptions.join(" ");

    assert.doesNotMatch(
      serialized,
      /rating|review|price|credential|évaluation|avis|prix|diplôme|تقييم|مراجعة|سعر|اعتماد/i,
    );
  });
});
