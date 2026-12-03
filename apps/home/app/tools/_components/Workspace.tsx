"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function TextEditor({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  readOnly?: boolean;
}) {
  const id = useId(),
    dialog = useRef<HTMLDialogElement>(null);
  const count = Array.from(value).length;
  return (
    <div className="tk-field tk-editor">
      <div className="tk-editor-heading">
        <label htmlFor={id}>{label}</label>
        <button
          type="button"
          className="tk-text-button"
          onClick={() => dialog.current?.showModal()}
          aria-label={`${label} 크게 ${readOnly ? "보기" : "편집"}`}
        >
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />
          </svg>
          크게 {readOnly ? "보기" : "편집"}
        </button>
      </div>
      <textarea
        id={id}
        className="tk-textarea ev-textarea"
        value={value}
        readOnly={readOnly}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange?.(e.target.value)}
      />
      <span className="tk-editor-count">
        {count.toLocaleString()}자
        {!readOnly && maxLength && ` / 최대 ${maxLength.toLocaleString()}자`}
      </span>
      <dialog
        className="tk-editor-dialog"
        ref={dialog}
        aria-labelledby={`${id}-title`}
      >
        <header>
          <div>
            <h2 id={`${id}-title`}>{label}</h2>
            <p>
              {readOnly
                ? "긴 결과를 넓은 화면에서 확인하세요."
                : "여기서 고친 내용은 원래 입력창에도 바로 반영됩니다."}
            </p>
          </div>
          <button
            type="button"
            className="tk-btn ghost"
            onClick={() => dialog.current?.close()}
          >
            닫기
          </button>
        </header>
        <textarea
          className="tk-textarea"
          aria-label={`${label} 확대 ${readOnly ? "보기" : "편집"}`}
          value={value}
          readOnly={readOnly}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
        />
        <footer>
          <span>{count.toLocaleString()}자</span>
          <button
            type="button"
            className="tk-btn"
            onClick={() => dialog.current?.close()}
          >
            확인
          </button>
        </footer>
      </dialog>
    </div>
  );
}

/** Paging only affects presentation; callers retain the complete source for exports/calculations. */
export function CollectionView<T>({
  items,
  label,
  getText,
  children,
  reveal,
  pageSize: initialPageSize = 12,
  empty = "표시할 항목이 없습니다.",
}: {
  items: readonly T[];
  label: string;
  getText?: (item: T) => string;
  children: (items: readonly T[]) => ReactNode;
  reveal?: { index: number };
  pageSize?: number;
  empty?: string;
}) {
  const [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [pageSize, setPageSize] = useState(initialPageSize);
  const lastReveal = useRef<typeof reveal>(undefined);
  // Only an explicit add/import request changes the page, not ordinary edits or resizing.
  useEffect(() => {
    if (reveal && reveal !== lastReveal.current) {
      setQuery("");
      setPage(Math.floor(Math.max(0, reveal.index) / pageSize));
    }
    lastReveal.current = reveal;
  }, [reveal, pageSize]);
  const filtered =
    query && getText
      ? items.filter((item) =>
          getText(item).toLocaleLowerCase().includes(query.toLocaleLowerCase()),
        )
      : items;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)),
    current = Math.min(page, pages - 1);
  return (
    <div className="tk-collection">
      <div className="tk-collection-toolbar">
        {getText && (
          <label className="tk-collection-search">
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <circle cx="10" cy="10" r="6" />
              <path d="m15 15 5 5" />
            </svg>
            <input
              type="search"
              aria-label={`${label} 검색`}
              placeholder={`${label} 검색`}
              value={query}
              maxLength={100}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </label>
        )}
        <span className="tk-collection-count" role="status">
          {filtered.length.toLocaleString()}개
          {query ? ` / 전체 ${items.length.toLocaleString()}개` : ""}
        </span>
        {items.length > initialPageSize && (
          <label className="tk-collection-size">
            <span>한 번에</span>
            <select
              className="tk-select"
              aria-label={`${label} 한 번에 볼 개수`}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
            >
              {[...new Set([initialPageSize, 24, 48])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n}개
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      {filtered.length ? (
        children(filtered.slice(current * pageSize, (current + 1) * pageSize))
      ) : (
        <p className="tk-empty-state">
          {query ? "검색 조건에 맞는 항목이 없습니다." : empty}
        </p>
      )}
      {pages > 1 && (
        <nav className="tk-pagination" aria-label={`${label} 페이지`}>
          <span>
            {current * pageSize + 1}–
            {Math.min((current + 1) * pageSize, filtered.length)} /{" "}
            {filtered.length}개
          </span>
          <div>
            <button
              type="button"
              className="tk-btn ghost"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              이전
            </button>
            <span aria-live="polite">
              {current + 1} / {pages}
            </span>
            <button
              type="button"
              className="tk-btn ghost"
              disabled={current + 1 >= pages}
              onClick={() => setPage(current + 1)}
            >
              다음
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
