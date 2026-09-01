import { FooterColumn } from "@/components/footer/footer-column";
import type { FooterLink } from "@/config/footer";
import { Link } from "@/i18n/navigation";

export type FooterLinkGroupProps = {
  title: string;
  links: readonly FooterLink[];
  headingId: string;
};

export function FooterLinkGroup({
  title,
  links,
  headingId,
}: FooterLinkGroupProps) {
  return (
    <FooterColumn>
      <h2
        className="mb-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[0.78rem] font-[740] tracking-[0.06em] text-[#9ee0d8] uppercase"
        id={headingId}
      >
        {title}
      </h2>
      <nav aria-labelledby={headingId}>
        <ul className="m-0 grid list-none gap-0.5 p-0">
          {links.map((link) => (
            <li className="min-w-0" key={link.href + link.label}>
              <Link
                className="inline-flex min-h-10 max-w-full items-center text-[0.88rem] leading-snug font-[520] text-[#d5e0e2] no-underline transition-colors [overflow-wrap:anywhere] hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
                href={link.href}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </FooterColumn>
  );
}
