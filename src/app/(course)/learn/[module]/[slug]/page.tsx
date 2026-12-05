import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import { getAllPages, getPageWithNavigation } from "@/lib/content/loader";
import { getNavigationTree } from "@/lib/content/nav";
import { remarkRewriteMdLinks } from "@/lib/content/remarkRewriteMdLinks";
import { remarkCourseFences } from "@/lib/content/remarkCourseFences";
import { AudienceToggle } from "@/components/course/AudienceToggle";
import { TableOfContents } from "@/components/course/TableOfContents";
import { PageNav } from "@/components/course/PageNav";
import { DisclaimerNote } from "@/components/course/DisclaimerNote";
import { mdxComponents } from "@/components/course/MdxComponents";
import { VisitTracker } from "@/components/course/VisitTracker";

interface Props {
  params: Promise<{ module: string; slug: string }>;
}

export async function generateStaticParams() {
  const pages = getAllPages();
  return pages.map((p) => ({ module: p.module, slug: p.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { module: moduleSlug, slug } = await params;
  const result = getPageWithNavigation(moduleSlug, slug);
  if (!result) return {};
  return { title: `${result.page.title} | Learn GenAI` };
}

export default async function CoursePage({ params }: Props) {
  const { module: moduleSlug, slug } = await params;
  const result = getPageWithNavigation(moduleSlug, slug);
  if (!result) notFound();

  const { page, prev, next } = result;
  const { flatPages, modules } = getNavigationTree();

  const mod = modules.find((m) => m.slug === moduleSlug);
  const moduleLabel = mod ? `${String(mod.number).padStart(2, "0")} · ${mod.title}` : moduleSlug;

  const mdxOptions = {
    parseFrontmatter: false,
    mdxOptions: {
      format: "md" as const,
      remarkPlugins: [
        remarkGfm,
        // Fences first, so links inside quiz/objectives/exercise Markdown get rewritten too
        remarkCourseFences() as never,
        remarkRewriteMdLinks(page.filePath, flatPages) as never,
      ],
      rehypePlugins: [
        rehypeRaw,
        rehypeSlug,
        [rehypeAutolinkHeadings, { behavior: "wrap" }],
        rehypeHighlight,
      ] as never[],
    },
  };

  return (
    <div className="flex flex-col min-h-full">
      <VisitTracker href={page.href} title={page.title} module={page.module} />
      <div className="bg-sun-bg border-b border-sun-line px-6 lg:px-8 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sun-subtle mb-1">
          {moduleLabel}
        </p>
        <h1 className="font-display text-xl font-semibold text-sun-dark tracking-[-0.02em] leading-tight">
          {page.title}
        </h1>
      </div>

      {/* Content row */}
      <div className="flex gap-8 flex-1 px-6 lg:px-8 py-6">
        <div className="flex-1 min-w-0 max-w-5xl">
          <AudienceToggle />
          <article>
            <div className="prose max-w-none">
              <MDXRemote source={page.rawContent} options={mdxOptions} components={mdxComponents} />
            </div>
          </article>
        </div>
        {page.toc.length > 0 && (
          <aside className="hidden lg:block w-64 shrink-0">
            <TableOfContents toc={page.toc} />
          </aside>
        )}
      </div>

      {/* Sticky prev/next + disclaimer footer */}
      <div className="sticky bottom-0 z-10 bg-sun-bg border-t border-sun-line">
        <div className="pl-6 lg:pl-8 pr-24 py-3">
          <PageNav prev={prev} next={next} className="flex justify-between" />
        </div>
        <div className="border-t border-sun-yellow-bdr">
          <DisclaimerNote />
        </div>
      </div>
    </div>
  );
}
