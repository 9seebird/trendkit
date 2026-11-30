import { notFound } from "next/navigation";
import ToolPage, { toolMetadata } from "../_components/ToolPage";
import { everydayTools } from "@/lib/everyday/catalog";

function toolInfo(slug: string) {
  const tool = everydayTools.find((item) => item.slug === slug);
  if (!tool) notFound();
  return tool;
}

export function everydayMetadata(slug: string) {
  const tool = toolInfo(slug);
  return toolMetadata(slug, tool.name, tool.lead);
}

export function EverydayPage({ slug, children }: { slug: string; children: React.ReactNode }) {
  const tool = toolInfo(slug);
  return <ToolPage slug={slug} lead={tool.lead} related={tool.related} faq={[tool.faq]}
    article={<><h2>사용 방법</h2><p>{tool.instructions}</p></>}>{children}</ToolPage>;
}
