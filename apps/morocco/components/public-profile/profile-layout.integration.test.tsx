// @vitest-environment node
import { NextIntlClientProvider } from "next-intl";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OpeningHoursCard } from "@/components/public-profile/opening-hours-card";
import { ProfileContactCard } from "@/components/public-profile/profile-layout";
import {
  formatConsultationFee,
  formatPhoneNumber,
} from "@/components/public-profile/profile-links";
import messages from "@/messages/en.json";

const copy = {
  title: "Get in touch",
  description: "Contact this listing.",
  missing: (channels: string) => `Not provided: ${channels}`,
  requestLabel: "Send a request",
  labels: {
    phone: "Phone",
    whatsapp: "WhatsApp",
    email: "Email",
    website: "Website",
  },
  actions: { phone: "Call", whatsapp: "Chat", email: "Write", website: "Visit" },
};

describe("public profile contact details", () => {
  it("groups Moroccan numbers and leaves unknown shapes untouched", () => {
    expect(formatPhoneNumber("+212612345678")).toBe("+212 6 12 34 56 78");
    expect(formatPhoneNumber("00212 5 22 33 44 55")).toBe("+212 5 22 33 44 55");
    expect(formatPhoneNumber("0612345678")).toBe("06 12 34 56 78");
    expect(formatPhoneNumber("+33 1 23 45 67 89")).toBe("+33 1 23 45 67 89");
  });

  it("shows every published channel with its action and lists the missing ones once", () => {
    const html = renderToStaticMarkup(
      createElement(ProfileContactCard, {
        id: "contacts",
        copy,
        contacts: [
          { type: "whatsapp", value: "+212 6 61 00 00 00", isPrimary: false },
          { type: "phone", value: "+212522000000", isPrimary: true },
          { type: "phone", value: "+212522000000", isPrimary: false },
        ],
      }),
    );

    expect(html).toContain('href="tel:+212522000000"');
    expect(html).toContain("+212 5 22 00 00 00");
    expect(html).toContain('href="https://wa.me/212661000000"');
    expect(html).toContain("+212 6 61 00 00 00");
    expect(html).toContain("Chat");
    expect(html.match(/tel:\+212522000000/g)).toHaveLength(1);
    expect(html).toContain("Not provided: Email, Website");
    expect(html).toContain('href="#');
  });

  it("formats indicative fees in the country currency", () => {
    expect(formatConsultationFee({ minimum: 250 }, "fr", "MAD")).toMatch(/250/);
    const range = formatConsultationFee({ minimum: 200, maximum: 400 }, "en", "MAD");
    expect(range).toMatch(/200/);
    expect(range).toMatch(/400/);
  });

  it("lists every weekday with closed days marked and no live status on the server", () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Casablanca">
        <OpeningHoursCard
          notProvided="Not provided"
          places={[{
            key: "default",
            label: null,
            hours: {
              weekly: {
                mon: { kind: "intervals", intervals: [{ start: 510, end: 750 }, { start: 900, end: 1140 }] },
                tue: { kind: "closed" },
                wed: { kind: "closed" },
                thu: { kind: "closed" },
                fri: { kind: "closed" },
                sat: { kind: "open24h" },
                sun: { kind: "closed" },
              },
              note: "Closed on public holidays",
            },
          }]}
          title="Opening hours"
        />
      </NextIntlClientProvider>,
    );
    expect(html).toMatch(/08:30.12:30, 15:00.19:00/);
    expect(html.match(/>Closed</g)).toHaveLength(5);
    expect(html).toContain("Open 24 hours");
    expect(html).toContain("Closed on public holidays");
    expect(html).not.toContain("Open now");
    expect(html).not.toContain("Closed now");
  });

  it("says when no opening hours are provided", () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="Africa/Casablanca">
        <OpeningHoursCard notProvided="Not provided" places={[]} title="Opening hours" />
      </NextIntlClientProvider>,
    );
    expect(html).toContain("Not provided");
    expect(html).not.toContain('data-testid="opening-hours"');
  });
});
