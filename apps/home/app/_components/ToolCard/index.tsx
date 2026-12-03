"use client";
// 모든 화면(홈·도구 목록·관련 도구)이 같이 쓰는 도구 카드 하나
import Link from "next/link";
import type { CatalogItem } from "@/lib/catalog";
import { NEW_TOOL_KEYS } from "@/lib/catalog";
import { rememberTool, trackTool } from "@/lib/tool-activity";
import { FavoriteButton } from "../ToolLibrary";

export default function ToolCard({
  item,
  compact = false,
}: {
  item: CatalogItem;
  compact?: boolean;
}) {
  return (
    <article className="tk-card-shell">
      <Link
        href={item.href}
        className={`tk-card${compact ? " compact" : ""}`}
        target={item.external ? "_blank" : undefined}
        rel={item.external ? "noopener noreferrer" : undefined}
        onClick={() => {
          rememberTool(item.key);
          if (item.external) trackTool("open_external", item.key);
        }}
      >
        <span className="tk-card-top">
          <span
            className="ic"
            style={{ background: item.iconBg }}
            aria-hidden="true"
          >
            {item.icon}
          </span>
          {NEW_TOOL_KEYS.includes(item.key) && (
            <span className="tk-new-badge">NEW</span>
          )}
        </span>
        <span className="tx">
          <b>
            {item.name}
            {item.external && (
              <span className="ext" aria-label="새 창">
                ↗
              </span>
            )}
          </b>
          <small>{item.short}</small>
        </span>
        {!compact && (
          <span className="tk-card-bottom">
            <em className="cat">{item.category}</em>
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
        )}
      </Link>
      <FavoriteButton toolKey={item.key} />
    </article>
  );
}
