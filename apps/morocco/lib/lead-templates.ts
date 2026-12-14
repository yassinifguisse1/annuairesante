/**
 * Localized quick-reply templates and outbound link builders for Provider CRM
 * Lead Detail. Pure TypeScript with no browser or Node globals.
 */

import { whatsappLink } from "./phone.ts";

export const LEAD_REPLY_TEMPLATE_IDS = [
  "confirm_receipt",
  "ask_availability",
  "invite_callback",
] as const;
export type LeadReplyTemplateId = (typeof LEAD_REPLY_TEMPLATE_IDS)[number];

export type LeadReplyLocale = "fr" | "ar" | "en";

export type LeadReplyTemplateParams = {
  contactName: string;
  providerName: string;
};

export type RenderedLeadReplyTemplate = {
  id: LeadReplyTemplateId;
  subject: string;
  body: string;
};

type TemplateBuilder = (params: { contact: string; provider: string }) => {
  subject: string;
  body: string;
};

function sanitizeParam(value: string): string {
  return value.trim().replaceAll(/\s+/g, " ");
}

function greeting(locale: LeadReplyLocale, contact: string): string {
  if (locale === "ar") {
    return contact ? `مرحباً ${contact}،` : "مرحباً،";
  }
  if (locale === "en") {
    return contact ? `Hello ${contact},` : "Hello,";
  }
  return contact ? `Bonjour ${contact},` : "Bonjour,";
}

function signature(locale: LeadReplyLocale, provider: string): string {
  if (locale === "ar") {
    return provider ? `مع خالص التحية،\n${provider}` : "مع خالص التحية";
  }
  if (locale === "en") {
    return provider ? `Best regards,\n${provider}` : "Best regards";
  }
  return provider ? `Cordialement,\n${provider}` : "Cordialement";
}

const TEMPLATES: Record<LeadReplyTemplateId, Record<LeadReplyLocale, TemplateBuilder>> = {
  confirm_receipt: {
    fr: ({ contact, provider }) => ({
      subject: provider
        ? `Confirmation de réception de votre demande — ${provider}`
        : "Confirmation de réception de votre demande",
      body: [
        greeting("fr", contact),
        "",
        provider
          ? `Nous avons bien reçu votre demande adressée à ${provider}. Nous revenons vers vous dans les plus brefs délais.`
          : "Nous avons bien reçu votre demande. Nous revenons vers vous dans les plus brefs délais.",
        "",
        signature("fr", provider),
      ].join("\n"),
    }),
    en: ({ contact, provider }) => ({
      subject: provider
        ? `Request received — ${provider}`
        : "Request received",
      body: [
        greeting("en", contact),
        "",
        provider
          ? `Thank you for contacting ${provider}. We have received your request and will get back to you as soon as possible.`
          : "Thank you for contacting us. We have received your request and will get back to you as soon as possible.",
        "",
        signature("en", provider),
      ].join("\n"),
    }),
    ar: ({ contact, provider }) => ({
      subject: provider
        ? `تأكيد استلام طلبكم — ${provider}`
        : "تأكيد استلام طلبكم",
      body: [
        greeting("ar", contact),
        "",
        provider
          ? `لقد استلمنا طلبكم الموجه إلى ${provider} بنجاح، وسنعود إليكم في أقرب وقت ممكن.`
          : "لقد استلمنا طلبكم بنجاح، وسنعود إليكم في أقرب وقت ممكن.",
        "",
        signature("ar", provider),
      ].join("\n"),
    }),
  },
  ask_availability: {
    fr: ({ contact, provider }) => ({
      subject: provider
        ? `Vos disponibilités pour un rendez-vous — ${provider}`
        : "Vos disponibilités pour un rendez-vous",
      body: [
        greeting("fr", contact),
        "",
        provider
          ? `Suite à votre demande auprès de ${provider}, pourriez-vous nous indiquer vos jours et créneaux horaires préférés afin de convenir d’un rendez-vous ?`
          : "Suite à votre demande, pourriez-vous nous indiquer vos jours et créneaux horaires préférés afin de convenir d’un rendez-vous ?",
        "",
        signature("fr", provider),
      ].join("\n"),
    }),
    en: ({ contact, provider }) => ({
      subject: provider
        ? `Your availability for an appointment — ${provider}`
        : "Your availability for an appointment",
      body: [
        greeting("en", contact),
        "",
        provider
          ? `Following up on your request to ${provider}, could you please share your preferred days and time slots so we can arrange an appointment?`
          : "Following up on your request, could you please share your preferred days and time slots so we can arrange an appointment?",
        "",
        signature("en", provider),
      ].join("\n"),
    }),
    ar: ({ contact, provider }) => ({
      subject: provider
        ? `أوقات تفرغكم لتحديد موعد — ${provider}`
        : "أوقات تفرغكم لتحديد موعد",
      body: [
        greeting("ar", contact),
        "",
        provider
          ? `بخصوص طلبكم لدى ${provider}، هل يمكنكم إخبارنا بالأيام والأوقات المناسبة لكم حتى نتمكن من تحديد موعد؟`
          : "بخصوص طلبكم، هل يمكنكم إخبارنا بالأيام والأوقات المناسبة لكم حتى نتمكن من تحديد موعد؟",
        "",
        signature("ar", provider),
      ].join("\n"),
    }),
  },
  invite_callback: {
    fr: ({ contact, provider }) => ({
      subject: provider
        ? `Rappel téléphonique — ${provider}`
        : "Rappel téléphonique",
      body: [
        greeting("fr", contact),
        "",
        provider
          ? `Nous souhaitons échanger avec vous au sujet de votre demande auprès de ${provider}. À quel moment pouvons-nous vous rappeler par téléphone ?`
          : "Nous souhaitons échanger avec vous au sujet de votre demande. À quel moment pouvons-nous vous rappeler par téléphone ?",
        "",
        signature("fr", provider),
      ].join("\n"),
    }),
    en: ({ contact, provider }) => ({
      subject: provider
        ? `Phone callback — ${provider}`
        : "Phone callback",
      body: [
        greeting("en", contact),
        "",
        provider
          ? `We would like to speak with you regarding your request to ${provider}. What time works best for us to call you back?`
          : "We would like to speak with you regarding your request. What time works best for us to call you back?",
        "",
        signature("en", provider),
      ].join("\n"),
    }),
    ar: ({ contact, provider }) => ({
      subject: provider
        ? `مكالمة هاتفية بخصوص طلبكم — ${provider}`
        : "مكالمة هاتفية بخصوص طلبكم",
      body: [
        greeting("ar", contact),
        "",
        provider
          ? `نود التواصل معكم هاتفياً بخصوص طلبكم لدى ${provider}. ما هو الوقت الأنسب لإعادة الاتصال بكم؟`
          : "نود التواصل معكم هاتفياً بخصوص طلبكم. ما هو الوقت الأنسب لإعادة الاتصال بكم؟",
        "",
        signature("ar", provider),
      ].join("\n"),
    }),
  },
};

export function renderLeadReplyTemplate(
  id: LeadReplyTemplateId,
  locale: LeadReplyLocale,
  params: LeadReplyTemplateParams,
): RenderedLeadReplyTemplate {
  const rendered = TEMPLATES[id][locale]({
    contact: sanitizeParam(params.contactName),
    provider: sanitizeParam(params.providerName),
  });
  return { id, ...rendered };
}

export function getLeadReplyTemplates(
  locale: LeadReplyLocale,
  params: LeadReplyTemplateParams,
): RenderedLeadReplyTemplate[] {
  return LEAD_REPLY_TEMPLATE_IDS.map((id) =>
    renderLeadReplyTemplate(id, locale, params),
  );
}

/**
 * Build a WhatsApp click-to-chat URL with prefilled text for an E.164 phone
 * number. Returns `null` if the phone number is not valid E.164.
 */
export function buildWhatsAppTemplateUrl(
  phone: string,
  text: string,
): string | null {
  const base = whatsappLink(phone);
  if (base === null) return null;
  const trimmed = text.trim();
  if (trimmed.length === 0) return base;
  return `${base}?text=${encodeURIComponent(trimmed)}`;
}

/**
 * Build an RFC 6068 `mailto:` URL with percent-encoded `subject` and `body`
 * parameters. Returns `null` for blank or malformed email addresses.
 */
export function buildMailtoTemplateUrl(
  email: string,
  subject: string,
  body: string,
): string | null {
  const trimmedEmail = email.trim();
  if (
    trimmedEmail.length === 0 ||
    /[\s\u0000-\u001F\u007F]/.test(trimmedEmail) ||
    !trimmedEmail.includes("@")
  ) {
    return null;
  }
  const encodedEmail = encodeURIComponent(trimmedEmail).replaceAll("%40", "@");
  const params: string[] = [];
  if (subject.trim().length > 0) {
    params.push(`subject=${encodeURIComponent(subject.trim())}`);
  }
  if (body.trim().length > 0) {
    params.push(`body=${encodeURIComponent(body.trim())}`);
  }
  return params.length > 0
    ? `mailto:${encodedEmail}?${params.join("&")}`
    : `mailto:${encodedEmail}`;
}
