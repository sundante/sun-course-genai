import type { Metadata } from "next";
import { Header } from "@/components/course/Header";

export const metadata: Metadata = {
  title: "Terms of Use and Policy | Learn GenAI",
  description: "Learn GenAI content is AI-generated, may be wrong, and is for educational and informational purposes only.",
};

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "AI-generated content",
    body: [
      "The content on this site is generated with AI. It can be wrong, incomplete, outdated or misleading, including explanations, code, numbers, prices, benchmarks, model details, news and references.",
      "Always verify anything that matters to you against primary and official sources before you rely on it. Review and test any code before you run it.",
    ],
  },
  {
    title: "Educational and informational use only",
    body: [
      "This site is for educational and informational purposes only. It is not professional, legal, financial, medical, security or career advice, and completing any part of it is not a certification or qualification.",
    ],
  },
  {
    title: "Ownership of information",
    body: [
      "Neither sunmintz nor Learn GenAI claims ownership of the information presented here. Names, trademarks, research, data, model details, news and other third-party material belong to their respective owners.",
      "Mentioning a company, product or model does not imply endorsement, partnership or affiliation. If you own something shown here and want it corrected or removed, email us at the address below.",
    ],
  },
  {
    title: "No warranty and no liability",
    body: [
      "The site is provided as is, without warranties of any kind. To the extent the law allows, sunmintz, Learn GenAI and the author are not liable for any loss or damage arising from your use of the site or reliance on its content. You use it at your own risk.",
    ],
  },
  {
    title: "Privacy",
    body: [
      "The site has no accounts and does not ask for personal information. Preferences such as theme, audience view, the last lesson opened and cached model data are stored in your own browser, and you can clear them at any time.",
      "Our hosting provider may keep standard server logs, such as IP address and browser type. Some pages, including the AI Model Hub, request data directly from third-party services, which receive the usual request details from your browser and apply their own privacy policies.",
    ],
  },
  {
    title: "External links and changes",
    body: [
      "We are not responsible for the content or practices of sites we link to. These terms may change; the version on this page applies. If you do not agree with them, please do not use the site.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-sun-bg">
      <Header />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <h1 className="text-2xl font-bold tracking-tight text-sun-dark">Terms of Use and Policy</h1>
        <p className="mt-1 text-xs text-sun-muted">Last updated: 5 December 2026</p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-7">
            <h2 className="text-base font-bold text-sun-dark">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p} className="mt-2 text-sm leading-relaxed text-sun-muted">{p}</p>
            ))}
          </section>
        ))}
        <section id="contact" className="mt-7 scroll-mt-20">
          <h2 className="text-base font-bold text-sun-dark">Contact</h2>
          <p className="mt-2 text-sm leading-relaxed text-sun-muted">
            Questions, corrections or removal requests:{" "}
            <a href="mailto:admin@sunmintz.com" className="font-semibold text-sun-dark underline underline-offset-2 hover:text-sun-amber">
              admin@sunmintz.com
            </a>
          </p>
        </section>
      </main>
    </div>
  );
}
