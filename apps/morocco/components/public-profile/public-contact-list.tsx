import { Globe2, Mail, MessageCircle, Phone } from "lucide-react";

import {
  contactDisplayValue,
  contactHref,
} from "@/components/public-profile/profile-layout";
import type { PublicProfessionalProfile } from "@/convex/publicDirectory/validators";

type Contact = PublicProfessionalProfile["contactMethods"][number];

export type PublicContactListProps = {
  contacts: readonly Contact[];
  labels: Record<Contact["type"], string>;
};

function ContactIcon({ type }: { type: Contact["type"] }) {
  if (type === "phone") return <Phone aria-hidden="true" size={17} />;
  if (type === "whatsapp") {
    return <MessageCircle aria-hidden="true" size={18} />;
  }
  if (type === "email") return <Mail aria-hidden="true" size={18} />;
  return <Globe2 aria-hidden="true" size={18} />;
}

export function PublicContactList({ contacts, labels }: PublicContactListProps) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {contacts.map((contact) => (
        <li key={`${contact.type}-${contact.value}`}>
          <a
            className="flex min-h-12 min-w-0 items-center gap-3 rounded-2xl bg-white p-2 pe-3 text-sm font-semibold text-[#142d32] no-underline shadow-[0_0_0_1px_rgba(20,45,50,0.08)] transition-[background-color,box-shadow] duration-150 hover:bg-[#f6fbfa] hover:shadow-[0_0_0_1px_rgba(8,127,120,0.35)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            href={contactHref(contact)}
            {...(contact.type === "website" || contact.type === "whatsapp"
              ? { rel: "noopener noreferrer", target: "_blank" }
              : {})}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#eefaf7] text-[#087f78]">
              <ContactIcon type={contact.type} />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-[#567176]">
                {labels[contact.type]}
              </span>
              <span className="block [overflow-wrap:anywhere]" dir="ltr">
                {contactDisplayValue(contact)}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
