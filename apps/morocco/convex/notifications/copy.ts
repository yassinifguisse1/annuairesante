import type { AppLocale } from "../../i18n/locales";
import { pathnames } from "../../routing/pathnames";
import type { NotificationListing, NotificationMessage } from "./validators";

/**
 * Plain-text transactional email copy in FR / AR / EN. Pure, so tests can
 * check every message for the absence of Lead personal data.
 */

type Rendered = { subject: string; text: string };

const brand: Record<AppLocale, string> = {
  fr: "Annuaire Santé Maroc",
  ar: "دليل الصحة المغرب",
  en: "Annuaire Santé Morocco",
};

const footer: Record<AppLocale, string> = {
  fr: "Vous recevez cet e-mail parce que votre compte est lié à cette fiche ou à cette demande.",
  ar: "تتلقى هذه الرسالة لأن حسابك مرتبط بهذه البطاقة أو بهذا الطلب.",
  en: "You are receiving this email because your account is linked to this listing or request.",
};

function workspacePath(listing: NotificationListing) {
  return listing.kind === "professional"
    ? pathnames.workspaceProfessional(listing.slug)
    : pathnames.workspaceCompany(listing.slug);
}

function inboxPath(listing: NotificationListing) {
  return listing.kind === "professional"
    ? pathnames.workspaceProfessionalLeads(listing.slug)
    : pathnames.workspaceCompanyLeads(listing.slug);
}

function leadPath(kind: NotificationListing["kind"], slug: string, leadId: string) {
  return kind === "professional"
    ? pathnames.workspaceProfessionalLead(slug, leadId)
    : pathnames.workspaceCompanyLead(slug, leadId);
}

function publicPath(listing: NotificationListing) {
  return listing.kind === "professional" ? pathnames.professional(listing.slug) : pathnames.company(listing.slug);
}

function reasonBlock(locale: AppLocale, reason: string | undefined) {
  if (!reason) return "";
  const label = { fr: "Motif :", ar: "السبب:", en: "Reason:" }[locale];
  return `\n\n${label}\n${reason}`;
}

const MAXIMUM_SUBJECT_NAME_LENGTH = 60;

/** Provider text on one line, so it can neither break a subject header nor fake a paragraph. */
function singleLine(value: string) {
  return value.replace(/[\s\p{Cc}]+/gu, " ").trim();
}

function subjectName(name: string) {
  const characters = Array.from(name);
  return characters.length <= MAXIMUM_SUBJECT_NAME_LENGTH
    ? name
    : `${characters.slice(0, MAXIMUM_SUBJECT_NAME_LENGTH - 1).join("").trimEnd()}…`;
}

function compose(locale: AppLocale, subject: string, lines: string[], url: string): Rendered {
  return {
    subject: `${subject} · ${brand[locale]}`,
    text: `${lines.filter(Boolean).join("\n\n")}\n\n${url}\n\n— ${brand[locale]}\n${footer[locale]}`,
  };
}

export function renderNotification(message: NotificationMessage, locale: AppLocale, origin: string): Rendered {
  const link = (path: string) => `${origin}/${locale}${path}`;
  switch (message.type) {
    case "new_lead": {
      const name = message.listing.name;
      const equipment = singleLine(message.equipmentName ?? "");
      if (equipment) {
        const short = subjectName(equipment);
        const copy = ({
          fr: [`Nouvelle demande pour « ${short} »`, `Une nouvelle demande de contact concernant « ${equipment} » est arrivée pour « ${name} ». Ouvrez votre boîte de réception pour la lire et répondre directement à la personne.`],
          ar: [`طلب جديد بخصوص «${short}»`, `وصل طلب تواصل جديد بخصوص «${equipment}» إلى «${name}». افتح صندوق الطلبات لقراءته والرد مباشرة على صاحبه.`],
          en: [`New request for "${short}"`, `A new contact request about "${equipment}" has arrived for "${name}". Open your inbox to read it and reply to the person directly.`],
        } as const)[locale];
        return compose(locale, copy[0], [copy[1]], link(inboxPath(message.listing)));
      }
      const copy = ({
        fr: ["Nouvelle demande reçue", `Une nouvelle demande de contact est arrivée pour « ${name} ». Ouvrez votre boîte de réception pour la lire et répondre directement à la personne.`],
        ar: ["طلب جديد", `وصل طلب تواصل جديد إلى «${name}». افتح صندوق الطلبات لقراءته والرد مباشرة على صاحبه.`],
        en: ["New request received", `A new contact request has arrived for "${name}". Open your inbox to read it and reply to the person directly.`],
      } as const)[locale];
      return compose(locale, copy[0], [copy[1]], link(inboxPath(message.listing)));
    }
    case "lead_confirmation": {
      const name = message.listing.name;
      const copy = ({
        fr: ["Votre demande a été envoyée", `Votre demande a bien été transmise à « ${name} ». Le professionnel vous répondra directement, par e-mail ou par téléphone, selon ses disponibilités.`, "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail. En cas d’urgence médicale, contactez les services d’urgence."],
        ar: ["تم إرسال طلبك", `تم إرسال طلبك إلى «${name}». سيتواصل معك مقدم الخدمة مباشرة عبر البريد الإلكتروني أو الهاتف حسب توفره.`, "إذا لم تكن أنت من أرسل هذا الطلب، فتجاهل هذه الرسالة. في حالة طوارئ طبية، اتصل بخدمات الطوارئ."],
        en: ["Your request was sent", `Your request has been sent to "${name}". The provider will reply to you directly, by email or phone, depending on their availability.`, "If you did not send this request, ignore this email. In a medical emergency, contact the emergency services."],
      } as const)[locale];
      return compose(locale, copy[0], [copy[1], copy[2]], link(publicPath(message.listing)));
    }
    case "claim_decision": {
      const name = message.listing.name;
      const copy = ({
        approved: {
          fr: ["Revendication approuvée", `Votre revendication de « ${name} » a été approuvée. Vous pouvez désormais gérer cette fiche depuis votre espace.`],
          ar: ["تمت الموافقة على المطالبة", `تمت الموافقة على مطالبتك بـ«${name}». يمكنك الآن إدارة هذه البطاقة من مساحتك.`],
          en: ["Claim approved", `Your claim for "${name}" has been approved. You can now manage this listing from your workspace.`],
        },
        rejected: {
          fr: ["Revendication refusée", `Votre revendication de « ${name} » n’a pas été acceptée.`],
          ar: ["تم رفض المطالبة", `لم يتم قبول مطالبتك بـ«${name}».`],
          en: ["Claim not accepted", `Your claim for "${name}" was not accepted.`],
        },
        information_requested: {
          fr: ["Informations demandées pour votre revendication", `Notre équipe a besoin d’informations complémentaires pour examiner votre revendication de « ${name} ». Répondez depuis votre espace.`],
          ar: ["مطلوب معلومات لمطالبتك", `يحتاج فريقنا إلى معلومات إضافية لدراسة مطالبتك بـ«${name}». أجب من مساحتك.`],
          en: ["Information requested for your claim", `Our team needs more information to review your claim for "${name}". Reply from your workspace.`],
        },
      } as const)[message.decision][locale];
      const url = message.decision === "approved" ? workspacePath(message.listing) : pathnames.workspaceClaims;
      return compose(locale, copy[0], [copy[1] + reasonBlock(locale, message.reason)], link(url));
    }
    case "verification_decision": {
      const name = message.listing.name;
      const copy = ({
        approved: {
          fr: ["Vérification approuvée", `La demande de vérification de « ${name} » a été approuvée.`],
          ar: ["تمت الموافقة على التحقق", `تمت الموافقة على طلب التحقق الخاص بـ«${name}».`],
          en: ["Verification approved", `The verification request for "${name}" has been approved.`],
        },
        rejected: {
          fr: ["Vérification refusée", `La demande de vérification de « ${name} » n’a pas été acceptée. Vous pouvez soumettre une nouvelle demande depuis votre espace.`],
          ar: ["تم رفض التحقق", `لم يتم قبول طلب التحقق الخاص بـ«${name}». يمكنك تقديم طلب جديد من مساحتك.`],
          en: ["Verification not accepted", `The verification request for "${name}" was not accepted. You can submit a new request from your workspace.`],
        },
        information_requested: {
          fr: ["Informations demandées pour la vérification", `Notre équipe a besoin d’informations complémentaires pour vérifier « ${name} ». Répondez depuis votre espace.`],
          ar: ["مطلوب معلومات للتحقق", `يحتاج فريقنا إلى معلومات إضافية للتحقق من «${name}». أجب من مساحتك.`],
          en: ["Information requested for verification", `Our team needs more information to verify "${name}". Reply from your workspace.`],
        },
        revoked: {
          fr: ["Vérification retirée", `Le statut vérifié de « ${name} » a été retiré.`],
          ar: ["تم سحب التحقق", `تم سحب حالة التحقق من «${name}».`],
          en: ["Verification removed", `The verified status of "${name}" has been removed.`],
        },
      } as const)[message.decision][locale];
      return compose(locale, copy[0], [copy[1] + reasonBlock(locale, message.reason)], link(`${workspacePath(message.listing)}?section=verification`));
    }
    case "listing_status": {
      const name = message.listing.name;
      const copy = ({
        changes_requested: {
          fr: ["Modifications demandées sur votre fiche", `Notre équipe demande des modifications sur « ${name} » avant sa publication. La fiche est revenue en brouillon : corrigez-la puis soumettez-la à nouveau.`],
          ar: ["مطلوب تعديلات على بطاقتك", `يطلب فريقنا تعديلات على «${name}» قبل نشرها. عادت البطاقة إلى المسودة: صحّحها ثم أعد إرسالها.`],
          en: ["Changes requested on your listing", `Our team has requested changes to "${name}" before it can be published. The listing is back in draft: update it and submit it again.`],
        },
        suspended: {
          fr: ["Votre fiche a été suspendue", `La fiche « ${name} » a été suspendue et n’est plus visible publiquement.`],
          ar: ["تم تعليق بطاقتك", `تم تعليق البطاقة «${name}» ولم تعد ظاهرة للعموم.`],
          en: ["Your listing was suspended", `The listing "${name}" has been suspended and is no longer public.`],
        },
        archived: {
          fr: ["Votre fiche a été archivée", `La fiche « ${name} » a été archivée. Elle n’est plus visible publiquement et ne peut plus être modifiée.`],
          ar: ["تمت أرشفة بطاقتك", `تمت أرشفة البطاقة «${name}». لم تعد ظاهرة للعموم ولا يمكن تعديلها.`],
          en: ["Your listing was archived", `The listing "${name}" has been archived. It is no longer public and can no longer be edited.`],
        },
        unpublished: {
          fr: ["Votre fiche a été dépubliée", `La fiche « ${name} » a été retirée de l’annuaire et est revenue en brouillon.`],
          ar: ["تم إلغاء نشر بطاقتك", `تمت إزالة البطاقة «${name}» من الدليل وعادت إلى المسودة.`],
          en: ["Your listing was unpublished", `The listing "${name}" has been removed from the directory and is back in draft.`],
        },
      } as const)[message.action][locale];
      return compose(locale, copy[0], [copy[1] + reasonBlock(locale, message.reason)], link(workspacePath(message.listing)));
    }
    case "follow_up_digest": {
      const total = message.dueCount + message.overdueCount;
      const copy = ({
        fr: ["Vos relances du jour", `Vous avez ${total} relance(s) à traiter aujourd’hui, dont ${message.overdueCount} en retard.`, "Demandes concernées :"],
        ar: ["متابعاتك لهذا اليوم", `لديك ${total} متابعة للقيام بها اليوم، منها ${message.overdueCount} متأخرة.`, "الطلبات المعنية:"],
        en: ["Your follow-ups for today", `You have ${total} follow-up(s) to handle today, ${message.overdueCount} of them overdue.`, "Requests:"],
      } as const)[locale];
      const links = message.leads.map((lead) => link(leadPath(lead.kind, lead.slug, lead.leadId))).join("\n");
      return compose(locale, copy[0], [copy[1], `${copy[2]}\n${links}`], link(pathnames.workspaceHome));
    }
    case "follow_up_due": {
      const name = message.listing.name;
      const copy = ({
        fr: ["Une relance est à faire maintenant", `Une relance prévue sur une demande reçue par « ${name} » arrive à échéance. Ouvrez la demande pour la traiter, puis marquez la relance comme terminée.`],
        ar: ["حان وقت متابعة", `حان موعد متابعة مبرمجة لطلب وصل إلى «${name}». افتح الطلب للقيام بها، ثم حدِّد المتابعة كمكتملة.`],
        en: ["A follow-up is due now", `A follow-up on a request received by "${name}" is due. Open the request to handle it, then mark the follow-up complete.`],
      } as const)[locale];
      return compose(locale, copy[0], [copy[1]], link(leadPath(message.listing.kind, message.listing.slug, message.leadId)));
    }
  }
}
