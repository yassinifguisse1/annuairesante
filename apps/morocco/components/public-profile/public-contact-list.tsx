import { Globe2, Mail, MessageCircle, Phone } from "lucide-react";

import type { PublicProfessionalProfile } from "@/convex/publicDirectory/validators";

type Contact = PublicProfessionalProfile["contactMethods"][number];

export type PublicContactListProps = {
  contacts: readonly Contact[];
  labels: Record<Contact["type"], string>;
};

function contactHref(contact: Contact) {
  if (contact.type === "phone") return `tel:${contact.value}`;
  if (contact.type === "whatsapp") {
    return `https://wa.me/${contact.value.replaceAll(/\D/g, "")}`;
  }
  if (contact.type === "email") return `mailto:${contact.value}`;
  return contact.value;
}

function ContactIcon({ type }: { type: Contact["type"] }) {
  if (type === "phone") return <Phone aria-hidden="true" size={18} />;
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
            className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl border border-[#142d3214] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#09645f] no-underline transition-colors hover:border-[#087f7859] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
            href={contactHref(contact)}
            {...(contact.type === "website" || contact.type === "whatsapp"
              ? { rel: "noopener noreferrer", target: "_blank" }
              : {})}
          >
            <span className="shrink-0 text-[#087f78]">
              <ContactIcon type={contact.type} />
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-[#567176]">
                {labels[contact.type]}
              </span>
              <span className="block truncate" dir="ltr">
                {contact.value}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
