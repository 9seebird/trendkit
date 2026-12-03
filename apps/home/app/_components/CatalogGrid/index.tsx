"use client";

// 분류 탭 + 도구 카드 목록. 홈과 도구 목록 페이지가 같이 쓴다.
// 탭은 화면에서만 거르고, 처음 그릴 때는 전부 보여 준다(검색엔진이 모든 링크를 읽게).
import { useEffect, useState } from "react";
import ToolCard from "../ToolCard";
import { CATALOG, CATEGORIES, type Category } from "@/lib/catalog";
import { useToolLibrary } from "../ToolLibrary";
import { clearRecentTools } from "@/lib/tool-activity";
import type { ReactNode } from "react";

export default function CatalogGrid({ limit, ad }: { limit?: number; ad?: ReactNode }) {
  const [cat, setCat] = useState<Category | "전체">("전체");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "favorites" | "recent">("all");
  const library = useToolLibrary();
  useEffect(() => {
    if (location.pathname === "/tools")
      setQuery(
        new URLSearchParams(location.search).get("q")?.slice(0, 100) ?? "",
      );
  }, []);
  const compact = (s: string) =>
    s.toLocaleLowerCase("ko").replace(/[\s·,._-]/g, "");
  const aliases: Record<string, string> = {
    "image-converter": "사진작게 사진줄이기 이미지작게",
    "csv-preview": "한글깨짐 엑셀깨짐 인코딩복구",
    signature: "싸인 사인",
    "text-diff": "글차이 글비교",
    "random-picker": "뽑기 제비뽑기 조짜기",
    "split-bill": "엔빵 n빵",
  };
  const terms = query.trim().split(/\s+/).filter(Boolean).map(compact);
  let list = CATALOG.filter(
    (c) =>
      (cat === "전체" || c.category === cat) &&
      (scope === "all" ||
        library[scope === "favorites" ? "favorites" : "recent"].includes(
          c.key,
        )) &&
      terms.every((term) =>
        compact(
          [
            c.name,
            c.short,
            c.category,
            ...(c.keywords ?? []),
            aliases[c.key] ?? "",
          ].join(" "),
        ).includes(term),
      ),
  );
  if (scope === "recent")
    list = list.sort(
      (a, b) => library.recent.indexOf(a.key) - library.recent.indexOf(b.key),
    );
  const shown =
    limit && cat === "전체" && scope === "all" && !query
      ? list.slice(0, limit)
      : list;
  return (
    <div className="tk-catalog">
      <div className="tk-catalog-controls">
        <div className="tk-catalog-search">
          <label htmlFor={limit ? "home-tool-search" : "all-tool-search"}>
            무엇을 하고 싶으세요?
          </label>
          <div className="tk-search-field">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              id={limit ? "home-tool-search" : "all-tool-search"}
              type="search"
              value={query}
              maxLength={100}
              placeholder="서명, 사진 작게, 한글 깨짐, 더치페이…"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="검색어 지우기"
              >
                ×
              </button>
            )}
          </div>
        </div>
        <div
          className="tk-library-tabs"
          role="group"
          aria-label="도구 모아 보기"
        >
          <button
            type="button"
            aria-pressed={scope === "all"}
            onClick={() => setScope("all")}
          >
            모든 도구
          </button>
          <button
            type="button"
            aria-pressed={scope === "favorites"}
            onClick={() => setScope("favorites")}
          >
            즐겨찾기 <span>{library.favorites.length}</span>
          </button>
          <button
            type="button"
            aria-pressed={scope === "recent"}
            onClick={() => setScope("recent")}
          >
            최근 사용 <span>{library.recent.length}</span>
          </button>
          {scope === "recent" && library.recent.length > 0 && (
            <button type="button" onClick={clearRecentTools}>
              최근 기록 지우기
            </button>
          )}
        </div>
      </div>
      <div className="tk-tabs" role="tablist" aria-label="도구 분류">
        {(["전체", ...CATEGORIES] as const).map((c) => {
          const n =
            c === "전체"
              ? CATALOG.length
              : CATALOG.filter((x) => x.category === c).length;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={cat === c}
              onClick={() => setCat(c)}
            >
              {c} <span>{n}</span>
            </button>
          );
        })}
      </div>
      <div className="tk-cards">
        {(ad ? shown.slice(0, 8) : shown).map((item) => (
          <ToolCard key={item.key} item={item} />
        ))}
      </div>
      {ad && <div className="tk-catalog-ad" hidden={!shown.length}>{ad}</div>}
      {ad && shown.length > 8 && <div className="tk-cards">
        {shown.slice(8).map((item) => <ToolCard key={item.key} item={item} />)}
      </div>}
      {!shown.length && (
        <p className="tk-catalog-empty" role="status">
          {scope === "favorites" && !library.favorites.length
            ? "도구의 별표를 누르면 여기에 모입니다."
            : scope === "recent" && !library.recent.length
              ? "사용한 도구가 여기에 표시됩니다."
              : "조건에 맞는 도구가 없어요. 다른 검색어를 입력해 보세요."}
        </p>
      )}
      {(query || scope !== "all") && (
        <p className="tk-catalog-count" aria-live="polite">
          {list.length}개 도구 · 즐겨찾기와 최근 사용은 이 브라우저에
          저장됩니다.
        </p>
      )}
    </div>
  );
}
