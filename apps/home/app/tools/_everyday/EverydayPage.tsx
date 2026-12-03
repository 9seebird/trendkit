import { notFound } from "next/navigation";
import ToolPage, { toolMetadata } from "../_components/ToolPage";
import { everydayTools } from "@/lib/everyday/catalog";
import { TOOL_GUIDES } from "@/lib/tool-guides";
import ToolGuide from "../_components/ToolGuide";

function toolInfo(slug: string) {
  const tool = everydayTools.find((item) => item.slug === slug);
  if (!tool) notFound();
  return tool;
}

export function everydayMetadata(slug: string) {
  const tool = toolInfo(slug);
  const guide = TOOL_GUIDES[slug];
  return toolMetadata(slug, guide?.title || tool.name, guide?.description || tool.lead);
}

export function EverydayPage({ slug, children }: { slug: string; children: React.ReactNode }) {
  const tool = toolInfo(slug);
  const guide = TOOL_GUIDES[slug];
  const faq = [tool.faq, ...(guide && guide.question !== tool.faq.q ? [{ q: guide.question, a: guide.answer }] : [])];
  return <ToolPage slug={slug} lead={tool.lead} related={tool.related} faq={faq}
    article={<><h2>사용 방법</h2><p>{tool.instructions}</p>{guide && <ToolGuide guide={guide} />}</>}>{children}</ToolPage>;
}
