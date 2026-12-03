"use client";

import { useEffect, useMemo, useState } from "react";
import { CollectionView } from "../_components/Workspace";
import { cleanUrl, formatNumber } from "@/lib/everyday/calculations";
import { decodeTable, detectDelimiter, encodeCsv, parseTable, type Delimiter, type Encoding } from "@/lib/everyday/csv";
import { CopyButton, downloadFile, FileDrop, Result, Select, TextArea, TextInput } from "./shared";

export function CleanLink() {
  const [text, setText] = useState("");
  const links = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 100).map((line) => {
    try { return { input: line, ...cleanUrl(line) }; }
    catch { return { input: line, url: "", removed: [] }; }
  });
  return <section className="tk-panel ev-stack">
    <TextArea label="정리할 링크" value={text} onChange={setText} placeholder="https://example.com/item?id=123&utm_source=share" />
    <div className="ev-actions">
      <button type="button" className="tk-btn ghost" onClick={() => setText("https://example.com/item?id=123&utm_source=share&fbclid=example#details")}>예시 넣기</button>
      <CopyButton text={links.flatMap((link) => link.url ? [link.url] : []).join("\n")} label="정리한 링크 모두 복사" />
    </div>
    {links.length > 0 && <CollectionView items={links} label="링크 결과" getText={link=>link.url || link.input}>{pageLinks=><ul className="ev-list" aria-label="정리한 링크">
      {pageLinks.map((link, index) => <li className="ev-box ev-stack" key={link.input + index}>
        <code>{link.url || link.input}</code>
        {link.url ? <div className="ev-actions">
          <small className="ev-muted">{link.removed.length ? "제거됨 · " + link.removed.join(", ") : "제거할 추적값이 없어요"}</small>
          <CopyButton text={link.url} />
        </div> : <span className="tk-warn">http:// 또는 https://로 시작하는 주소를 입력하세요.</span>}
      </li>)}
    </ul>}</CollectionView>}
    <p className="tk-note">한 번에 최대 100개를 정리합니다. 주소는 브라우저에서만 처리합니다.</p>
  </section>;
}

type Comparison = { status: "same" | "different" | "size" | "error"; offset?: number };

export function FileCompare() {
  const [files, setFiles] = useState<[File | null, File | null]>([null, null]);
  const [result, setResult] = useState<Comparison | null>(null);
  const [progress, setProgress] = useState(0);
  const [left, right] = files;

  function choose(slot: 0 | 1, picked: File[]) {
    if (!picked.length) return;
    setResult(null);
    setProgress(0);
    setFiles((previous) => picked.length >= 2 ? [picked[0], picked[1]] : slot === 0 ? [picked[0], previous[1]] : [previous[0], picked[0]]);
  }

  useEffect(() => {
    if (!left || !right) return;
    let cancelled = false;
    async function compare(a: File, b: File) {
      if (a.size !== b.size) { setResult({ status: "size" }); return; }
      const chunk = 4 * 1024 * 1024;
      for (let offset = 0; offset < a.size; offset += chunk) {
        const [first, second] = await Promise.all([a.slice(offset, offset + chunk).arrayBuffer(), b.slice(offset, offset + chunk).arrayBuffer()]);
        if (cancelled) return;
        const x = new Uint8Array(first);
        const y = new Uint8Array(second);
        for (let index = 0; index < x.length; index++) {
          if (x[index] === y[index]) continue;
          setResult({ status: "different", offset: offset + index + 1 });
          return;
        }
        const progress = Math.min(99, Math.round((offset + chunk) / a.size * 100));
        if (!cancelled) setProgress(progress);
      }
      if (!cancelled) setResult({ status: "same" });
    }
    void compare(left, right).catch(() => { if (!cancelled) setResult({ status: "error" }); });
    return () => { cancelled = true; };
  }, [left, right]);

  const visibleResult = result && ({
    same: "같은 파일입니다", different: "내용이 다른 파일입니다", size: "파일 크기가 다릅니다", error: "파일을 읽을 수 없어요",
  }[result.status]);
  return <section className="tk-panel ev-stack">
    <div className="ev-grid">
      <FileDrop label={left ? "첫 번째 · " + left.name : "첫 번째 파일 (또는 두 파일 놓기)"} onFiles={(picked) => choose(0, picked)} />
      <FileDrop label={right ? "두 번째 · " + right.name : "두 번째 파일"} onFiles={(picked) => choose(1, picked)} />
    </div>
    {(left || right) && <div className="ev-actions">
      {left && <span className="ev-muted">첫 번째 {formatNumber(left.size)}바이트</span>}
      {right && <span className="ev-muted">두 번째 {formatNumber(right.size)}바이트</span>}
      <button type="button" className="tk-btn ghost" onClick={() => { setResult(null); setFiles([null, null]); }}>다시 선택</button>
    </div>}
    {left && right && <div role="status">
      {!result ? <label className="tk-field"><span>파일 비교 중</span><progress max="100" value={progress} /></label>
        : <><Result label="비교 결과" value={visibleResult} />
          {result.offset !== undefined && <p className="tk-note">처음 다른 위치는 {formatNumber(result.offset)}번째 바이트예요.</p>}</>}
    </div>}
  </section>;
}

const encodingOptions = [
  { value: "auto", label: "자동 감지" }, { value: "utf-8", label: "UTF-8" },
  { value: "euc-kr", label: "한국어 (EUC-KR / CP949)" }, { value: "utf-16le", label: "UTF-16 LE" }, { value: "utf-16be", label: "UTF-16 BE" },
] as const;
const separatorOptions = [
  { value: "auto", label: "자동 감지" }, { value: ",", label: "쉼표 ," }, { value: "\t", label: "탭" },
  { value: ";", label: "세미콜론 ;" }, { value: "|", label: "세로줄 |" },
] as const;

export function CsvPreview() {
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<{
    file: File;
    bytes: Uint8Array;
  } | null>(null);
  const [error, setError] = useState("");
  const [encoding, setEncoding] = useState<Encoding | "auto">("auto");
  const [separator, setSeparator] = useState<Delimiter | "auto">("auto");
  const [header, setHeader] = useState(true);
  const [page, setPage] = useState(0);
  const bytes = loaded?.file === file ? loaded?.bytes : undefined;
  const decoded = useMemo(
    () => (bytes ? decodeTable(bytes, encoding) : null),
    [bytes, encoding],
  );
  const detected = useMemo(
    () =>
      decoded
        ? separator === "auto"
          ? detectDelimiter(decoded.text)
          : separator
        : null,
    [decoded, separator],
  );
  const table = useMemo(
    () => (decoded && detected ? parseTable(decoded.text, detected) : null),
    [decoded, detected],
  );
  const [query, setQuery] = useState("");
  const [filterColumn, setFilterColumn] = useState("all");
  const [dedupe, setDedupe] = useState(false);
  const [excluded, setExcluded] = useState<number[]>([]);
  const [columnQuery, setColumnQuery] = useState("");
  const pageSize = 50;
  const width =
    table?.rows.reduce((max, row) => Math.max(max, row.length), 0) || 0;
  const selectable = width <= 1000;
  const visibleWidth = Math.min(width, 1000);
  const columns = Array.from({ length: visibleWidth }, (_, i) => i).filter(
    (i) => !selectable || !excluded.includes(i),
  );
  const dataRows = table?.rows.slice(header ? 1 : 0) || [];
  const filtered = useMemo(() => {
    if (!dedupe && !query) return dataRows;
    const seen = new Set<string>();
    return dataRows.filter((row) => {
      if (dedupe) {
        const key = JSON.stringify(row);
        if (seen.has(key)) return false;
        seen.add(key);
      }
      const values = filterColumn === "all" ? row : [row[+filterColumn] || ""];
      return (
        !query ||
        values.some((s) => s.toLowerCase().includes(query.toLowerCase()))
      );
    });
  }, [table, header, query, filterColumn, dedupe]);
  const exportRows = [
    ...(header && table?.rows[0] ? [table.rows[0]] : []),
    ...filtered,
  ].map((row) => (selectable ? columns.map((i) => row[i] || "") : row));
  const rowCount = filtered.length;
  const pages = Math.max(1, Math.ceil(rowCount / pageSize));
  const current = Math.min(page, pages - 1);

  useEffect(() => {
    if (!file || file.size > 20 * 1024 * 1024) return;
    let active = true;
    void file
      .arrayBuffer()
      .then((buffer) => {
        if (active) setLoaded({ file, bytes: new Uint8Array(buffer) });
      })
      .catch(() => {
        if (active) setError("파일을 읽을 수 없어요.");
      });
    return () => {
      active = false;
    };
  }, [file]);

  function open(picked: File[]) {
    if (!picked[0]) return;
    setPage(0);
    setLoaded(null);
    setFile(picked[0]);
    setQuery("");
    setExcluded([]);
    setFilterColumn("all");
    setError(
      picked[0].size > 20 * 1024 * 1024 ? "20MB 이하 파일을 선택하세요." : "",
    );
  }

  return (
    <section className="tk-panel ev-stack">
      <FileDrop
        label={file?.name ?? "CSV 또는 TSV 파일"}
        accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
        onFiles={open}
      />
      <div className="ev-actions">
        <button
          className="tk-btn ghost"
          type="button"
          onClick={() =>
            open([
              new File(
                ['이름,메모\r\n하늘,"쉼표, 포함"\r\n별,0007'],
                "예시.csv",
                { type: "text/csv" },
              ),
            ])
          }
        >
          예시 파일 열기
        </button>
      </div>
      <div className="ev-grid">
        <Select
          label="글자 인코딩"
          value={encoding}
          options={encodingOptions}
          onChange={(value) => {
            setEncoding(value);
            setPage(0);
          }}
        />
        <Select
          label="열 구분자"
          value={separator}
          options={separatorOptions}
          onChange={(value) => {
            setSeparator(value);
            setPage(0);
          }}
        />
      </div>
      <label className="ev-check">
        <input
          type="checkbox"
          checked={header}
          onChange={(event) => {
            setHeader(event.target.checked);
            setPage(0);
          }}
        />
        <span>첫 줄을 제목으로 표시</span>
      </label>
      {error && (
        <p role="alert" className="tk-warn">
          {error}
        </p>
      )}
      {file && !error && !table && <p role="status">파일 읽는 중…</p>}
      {table && decoded && (
        <>
          <div className="ev-grid">
            <TextInput
              label="행 검색"
              value={query}
              onChange={(v) => {
                setQuery(v);
                setPage(0);
              }}
            />
            <Select
              label="검색할 열"
              value={filterColumn}
              onChange={(v) => {
                setFilterColumn(v);
                setPage(0);
              }}
              options={[
                { value: "all", label: "전체 열" },
                ...Array.from({ length: visibleWidth }, (_, i) => ({
                  value: String(i),
                  label:
                    (header ? table.rows[0]?.[i] : "") || String(i + 1) + "열",
                })),
              ]}
            />
          </div>
          <label className="ev-check">
            <input
              type="checkbox"
              checked={dedupe}
              onChange={(e) => {
                setDedupe(e.target.checked);
                setPage(0);
              }}
            />
            내용이 완전히 같은 중복 행 제외
          </label>
          {selectable ? (
            <details className="tk-disclosure">
              <summary>
                저장할 열 선택 ({columns.length}/{width})
              </summary>
              <div className="ev-stack" style={{padding:"0 14px 14px"}}>
                <TextInput label="열 이름 검색" value={columnQuery} onChange={setColumnQuery} maxLength={100} />
                <div className="ev-actions"><button type="button" className="tk-btn ghost" onClick={()=>setExcluded([])}>모든 열 선택</button><button type="button" className="tk-btn ghost" onClick={()=>setExcluded(Array.from({length:visibleWidth},(_,i)=>i))}>모든 열 해제</button></div>
              <div className="tk-column-options" role="group" aria-label="저장할 열">
                {Array.from({ length: visibleWidth }, (_, i) => i).filter(i=>!columnQuery || ((header ? table.rows[0]?.[i] : "") || String(i+1)+"열").toLowerCase().includes(columnQuery.toLowerCase())).map(i => (
                  <label className="ev-check" key={i}>
                    <input
                      type="checkbox"
                      checked={!excluded.includes(i)}
                      onChange={() =>
                        setExcluded((old) =>
                          old.includes(i)
                            ? old.filter((v) => v !== i)
                            : [...old, i],
                        )
                      }
                    />
                    {(header ? table.rows[0]?.[i] : "") || String(i + 1) + "열"}
                  </label>
                ))}
              </div>
              </div>
            </details>
          ) : (
            <p className="tk-note">
              1,000열이 넘는 파일은 열 선택 없이 전체 열을 저장합니다.
            </p>
          )}
          <p role="status" className="ev-muted">
            원본 {dataRows.length}행 중 {rowCount}개 데이터 행 ·{" "}
            {
              encodingOptions.find(
                (option) => option.value === decoded.encoding,
              )?.label
            }{" "}
            ·{" "}
            {
              separatorOptions.find((option) => option.value === detected)
                ?.label
            }
          </p>
          {table.malformed && (
            <p className="tk-warn">
              따옴표가 닫히지 않았거나 필드 형식이 어긋난 곳이 있어요. 구분자를
              확인해 주세요.
            </p>
          )}
          {decoded.text.includes("\uFFFD") && (
            <p className="tk-warn">
              일부 글자를 읽지 못했어요. 다른 인코딩으로 열어보세요.
            </p>
          )}
          <div
            className="ev-overflow"
            role="region"
            tabIndex={0}
            aria-label="CSV 미리보기 표"
          >
            <table className="tk-table ev-table">
              {header && table.rows[0] && (
                <thead>
                  <tr>
                    {columns.slice(0, 100).map((i) => (
                      <th scope="col" key={i}>
                        {table.rows[0][i] || ""}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {filtered
                  .slice(current * pageSize, (current + 1) * pageSize)
                  .map((row, index) => (
                    <tr key={index}>
                      {columns.slice(0, 100).map((i) => (
                        <td key={i}>{row[i] || ""}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="ev-actions">
            <button
              className="tk-btn ghost"
              type="button"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              이전
            </button>
            <span>
              {current + 1} / {pages} 페이지
            </span>
            <button
              className="tk-btn ghost"
              type="button"
              disabled={current + 1 === pages}
              onClick={() => setPage(current + 1)}
            >
              다음
            </button>
            <button
              className="tk-btn"
              type="button"
              disabled={
                !columns.length ||
                table.malformed ||
                decoded.text.includes("\uFFFD")
              }
              onClick={() =>
                downloadFile(
                  "\uFEFF" + encodeCsv(exportRows),
                  (file?.name.replace(/\.[^.]+$/, "") || "table") + "-utf8.csv",
                  "text/csv;charset=utf-8",
                )
              }
            >
              선택한 결과 CSV 저장
            </button>
          </div>
          <p className="tk-note">
            미리보기에는 행당 처음 100열, 페이지당 50행을 표시합니다. 저장
            파일에는 검색·중복 제외 결과와 선택한 열이 들어갑니다. 원본 파일은
            바꾸지 않습니다.
          </p>
        </>
      )}
    </section>
  );
}
