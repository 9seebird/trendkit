"use client";
import { useState } from "react";
import { CollectionView } from "../_components/Workspace";
import { encodeCsv, parseTable } from "@/lib/everyday/csv";
import { calendar, posterFields, spreadsheet } from "@/lib/everyday/exports";
import { tableFromWords } from "@/lib/everyday/ocr";
import PhotoReader from "./PhotoReader";
import { CopyButton, downloadFile, TextArea, TextInput } from "./shared";

export function PhotoTable() {
  const [rows, setRows] = useState<string[][]>([]);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [numbers, setNumbers] = useState(true);
  const [reveal, setReveal] = useState<{ index: number }>();
  const columns = Math.max(1, ...rows.map((r) => r.length));
  async function save() {
    setBusy(true);
    try {
      downloadFile(
        await spreadsheet(rows, numbers),
        "trendkit-사진표.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      setMessage("엑셀 파일을 저장했어요.");
    } catch {
      setMessage(
        "엑셀 저장 도구를 불러오지 못했어요. 다시 시도하거나 CSV로 저장하세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  function apply() {
    const result = parseTable(text, "\t", 501);
    if (result.malformed) {
      setMessage("따옴표를 확인하세요.");
      return;
    }
    const next = result.rows.slice(0, 500).map((r) => r.slice(0, 100));
    setRows(next);
    setReveal({ index: 0 });
    setMessage("편집 표에 반영했어요.");
  }
  return (
    <section className="tk-panel ev-stack">
      <PhotoReader
        sample="/examples/table.png"
        label="표 사진 선택"
        onRead={(r) => {
          const next = tableFromWords(r.words);
          setRows(next);
          setReveal({ index: 0 });
          setText(encodeCsv(next, "\t"));
          setMessage("");
        }}
      />
      <p className="tk-note">
        한 표가 크게 보이도록 정면에서 찍으세요. 셀 병합·손글씨·희미한 테두리는
        잘못 읽힐 수 있어요. 최대 500행·100열을 편집합니다. 선행 0, 긴 번호와
        수식처럼 보이는 문자는 텍스트로 보존합니다.
      </p>
      <TextArea
        label="탭으로 구분한 표 원문"
        value={text}
        onChange={setText}
        placeholder={"이름\t수량\t가격\n사과\t2\t3000"}
      />
      <label className="ev-check">
        <input
          type="checkbox"
          checked={numbers}
          onChange={(e) => setNumbers(e.target.checked)}
        />
        일반 숫자는 엑셀에서 계산할 수 있는 숫자로 저장
      </label>
      <div className="ev-actions">
        <button className="tk-btn ghost" onClick={apply}>
          원문을 표에 반영
        </button>
        <button
          className="tk-btn ghost"
          onClick={() => {
            const r = [
              ["이름", "수량", "가격"],
              ["사과", "2", "3000"],
              ["우유", "1", "2500"],
            ];
            setRows(r);
            setReveal({ index: 0 });
            setText(encodeCsv(r, "\t"));
          }}
        >
          예시 보기
        </button>
      </div>
      {!!rows.length && (
        <>
          <p>
            {rows.length}행 · {columns}열 · 셀을 눌러 수정하세요
          </p>
          <CollectionView
            items={rows.map((row, i) => ({ row, i }))}
            label="사진 표 행"
            pageSize={20}
            reveal={reveal}
          >
            {(pageRows) => (
              <div
                className="ev-overflow"
                tabIndex={0}
                role="region"
                aria-label="사진에서 가져온 표"
              >
                <table className="tk-table ev-table">
                  <tbody>
                    {pageRows.map(({ row, i }) => (
                      <tr key={i}>
                        {Array.from({ length: columns }, (_, j) => (
                          <td key={j}>
                            <input
                              className="ev-cell"
                              aria-label={`${i + 1}행 ${j + 1}열`}
                              value={row[j] || ""}
                              onChange={(e) =>
                                setRows((old) =>
                                  old.map((r, k) =>
                                    k === i
                                      ? Array.from(
                                          { length: columns },
                                          (_, c) =>
                                            c === j
                                              ? e.target.value
                                              : r[c] || "",
                                        )
                                      : r,
                                  ),
                                )
                              }
                            />
                          </td>
                        ))}
                        <td>
                          <button
                            className="tk-btn ghost"
                            aria-label={`${i + 1}행 삭제`}
                            onClick={() =>
                              setRows((r) => r.filter((_, k) => i !== k))
                            }
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CollectionView>
          <div className="ev-actions">
            <button
              className="tk-btn ghost"
              disabled={rows.length >= 500}
              onClick={() => {
                setReveal({ index: rows.length });
                setRows((r) => [...r, Array(columns).fill("")]);
              }}
            >
              행 추가
            </button>
            <button
              className="tk-btn ghost"
              disabled={columns >= 100}
              onClick={() =>
                setRows((r) =>
                  r.map((row) => [
                    ...Array.from({ length: columns }, (_, i) => row[i] || ""),
                    "",
                  ]),
                )
              }
            >
              열 추가
            </button>
            <button className="tk-btn" disabled={busy} onClick={save}>
              엑셀 XLSX 저장
            </button>
            <button
              className="tk-btn ghost"
              onClick={() =>
                downloadFile(
                  "\uFEFF" + encodeCsv(rows),
                  "trendkit-사진표.csv",
                  "text/csv;charset=utf-8",
                )
              }
            >
              CSV 저장
            </button>
            <CopyButton
              text={encodeCsv(rows, "\t")}
              label="엑셀에 붙여넣기용 복사"
            />
          </div>
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}

export function PosterCalendar() {
  const [source, setSource] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [last, setLast] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [location, setLocation] = useState("");
  const [message, setMessage] = useState("");
  function extract(text: string) {
    setSource(text);
    const f = posterFields(text);
    setTitle(f.title);
    setDate(f.date);
    setLast(f.date);
    setLocation(f.location);
    setStart(f.startTime);
    setEnd(f.endTime);
    setAllDay(!f.startTime);
    setMessage(
      f.date
        ? "읽어온 일정과 시간·장소를 확인하세요."
        : "연도까지 적힌 날짜를 찾지 못했어요. 날짜를 선택하세요.",
    );
  }
  function save() {
    try {
      const body = calendar({
        title,
        start: allDay ? date : date + "T" + start,
        end: allDay ? last : last + "T" + end,
        allDay,
        location,
        description: source,
      });
      downloadFile(body, "trendkit-일정.ics", "text/calendar;charset=utf-8");
      setMessage("ICS 파일을 열어 사용하는 캘린더에서 저장을 완료하세요.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <section className="tk-panel ev-stack">
      <PhotoReader
        label="포스터·안내문 사진 선택"
        onRead={(r) => extract(r.text)}
      />
      <TextArea
        label="읽어온 원문 또는 직접 붙여넣기"
        value={source}
        onChange={setSource}
      />
      <div className="ev-actions">
        <button
          className="tk-btn ghost"
          onClick={() => extract(source)}
          disabled={!source.trim()}
        >
          원문에서 일정 다시 읽기
        </button>
      </div>
      <TextInput
        label="일정 이름"
        value={title}
        onChange={setTitle}
        maxLength={200}
      />
      <label className="ev-check">
        <input
          type="checkbox"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
        />
        하루 종일
      </label>
      <div className="ev-grid">
        <TextInput
          label="시작일"
          type="date"
          value={date}
          onChange={(v) => {
            setDate(v);
            if (!last || last < v) setLast(v);
          }}
        />
        <TextInput
          label="마지막 날"
          type="date"
          value={last}
          onChange={setLast}
        />
        {!allDay && (
          <>
            <TextInput
              label="시작 시간 (한국 시간)"
              type="time"
              value={start}
              onChange={setStart}
            />
            <TextInput
              label="종료 시간 (한국 시간)"
              type="time"
              value={end}
              onChange={setEnd}
            />
          </>
        )}
      </div>
      <TextInput
        label="장소"
        value={location}
        onChange={setLocation}
        maxLength={300}
      />
      <button
        className="tk-btn"
        disabled={!title.trim() || !date || !last}
        onClick={save}
      >
        캘린더 파일 저장
      </button>
      <p role="status">{message}</p>
      <p className="tk-note">
        날짜가 여러 개인 포스터는 저장할 일정을 선택해 입력하세요. 사진만으로
        일정을 확정하지 않습니다. ICS는 Apple·Google·Outlook 캘린더에서 가져올
        수 있어요.
      </p>
    </section>
  );
}
