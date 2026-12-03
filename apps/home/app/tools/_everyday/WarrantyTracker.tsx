"use client";

import { CollectionView } from "../_components/Workspace";
import { useEffect, useState } from "react";
import {
  addMonths,
  calendar,
  posterFields,
  validDate,
} from "@/lib/everyday/exports";
import {
  warranties,
  saveWarranties,
  removeWarranty,
  type Warranty,
} from "@/lib/everyday/warranty-store";
import PhotoReader from "./PhotoReader";
import {
  downloadFile,
  FileDrop,
  NumberInput,
  Select,
  TextArea,
  TextInput,
} from "./shared";
const blank = (): Warranty => ({
  id: crypto.randomUUID(),
  name: "",
  purchased: "",
  expires: "",
  store: "",
  memo: "",
});
export default function WarrantyTracker() {
  const [items, setItems] = useState<Warranty[]>([]),
    [draft, setDraft] = useState<Warranty | null>(null),
    [months, setMonths] = useState("12"),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const today = new Date().toLocaleDateString("sv-SE");
  async function refresh() {
    try {
      setItems(await warranties());
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  function patch(change: Partial<Warranty>) {
    setDraft((d) => (d ? { ...d, ...change } : d));
  }
  const visible = items
    .filter(
      (i) =>
        (i.name + " " + i.store + " " + i.memo)
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (filter === "all" ||
          (filter === "active" && i.expires >= today) ||
          (filter === "soon" &&
            i.expires >= today &&
            i.expires <=
              new Date(Date.now() + 30 * 86400000).toLocaleDateString(
                "sv-SE",
              )) ||
          (filter === "expired" && i.expires < today)),
    )
    .sort((a, b) => a.expires.localeCompare(b.expires));
  async function save() {
    if (
      !draft ||
      !draft.name.trim() ||
      !validDate(draft.purchased) ||
      !validDate(draft.expires) ||
      draft.expires < draft.purchased
    ) {
      setMessage("물건 이름과 구매일·보증 종료일을 확인하세요.");
      return;
    }
    setBusy(true);
    try {
      await saveWarranties([{ ...draft, name: draft.name.trim() }]);
      setDraft(null);
      await refresh();
      setMessage("이 브라우저에 저장했어요.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function backup(files: File[]) {
    if (!files[0]) return;
    if (files[0].size > 40 * 1024 * 1024) {
      setMessage("백업은 40MB 이하 파일을 선택하세요.");
      return;
    }
    try {
      const data = JSON.parse(await files[0].text());
      if (
        data.version !== 1 ||
        !Array.isArray(data.items) ||
        data.items.length > 500
      )
        throw Error();
      const clean: Warranty[] = data.items.map((i: Warranty) => {
        if (
          !i ||
          typeof i.id !== "string" ||
          !/^[a-f\d-]{36}$/i.test(i.id) ||
          typeof i.name !== "string" ||
          !i.name.trim() ||
          i.name.length > 200 ||
          !validDate(i.purchased) ||
          !validDate(i.expires) ||
          i.expires < i.purchased ||
          typeof i.store !== "string" ||
          i.store.length > 200 ||
          typeof i.memo !== "string" ||
          i.memo.length > 32000 ||
          (i.receipt &&
            (!/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(
              i.receipt,
            ) ||
              i.receipt.length > 7_000_000))
        )
          throw Error();
        return {
          id: i.id,
          name: i.name,
          purchased: i.purchased,
          expires: i.expires,
          store: i.store,
          memo: i.memo,
          ...(i.receipt ? { receipt: i.receipt } : {}),
        };
      });
      await saveWarranties(clean);
      await refresh();
      setMessage(
        "백업의 물건을 합쳤어요. 같은 ID는 백업 내용으로 갱신했습니다.",
      );
    } catch {
      setMessage("올바른 TrendKit 보증기간 백업인지 확인하세요.");
    }
  }
  return (
    <section className="tk-panel ev-stack">
      <p className="tk-note">
        물건 정보와 영수증은 이 기기의 브라우저에만 저장해요. 사이트 데이터
        삭제·기기 변경 전에 백업하세요. 보증 조건은 제조사 안내를 확인해
        입력하세요.
      </p>
      <div className="ev-actions">
        <button
          className="tk-btn"
          onClick={() => {
            setDraft(blank());
            setMonths("12");
          }}
          disabled={items.length >= 500}
        >
          물건 등록
        </button>
        <button
          className="tk-btn ghost"
          disabled={!items.length}
          onClick={() =>
            downloadFile(
              JSON.stringify({ version: 1, items }),
              "trendkit-보증기간-백업.json",
              "application/json",
            )
          }
        >
          영수증 포함 백업
        </button>
      </div>
      <details>
        <summary>백업 복원</summary>
        <FileDrop
          label="TrendKit 보증기간 백업 합치기"
          accept=".json,application/json"
          onFiles={backup}
        />
      </details>
      {draft && (
        <div className="ev-box ev-stack">
          <h2>
            {items.some((i) => i.id === draft.id) ? "물건 수정" : "새 물건"}
          </h2>
          <PhotoReader
            key={draft.id}
            label="영수증에서 구매일·메모 읽기"
            onRead={(r, file) => {
              const f = posterFields(r.text);
              setDraft((d) =>
                d
                  ? { ...d, purchased: f.date || d.purchased, memo: r.text }
                  : d,
              );
              if (
                file.size <= 5 * 1024 * 1024 &&
                /^image\/(png|jpeg|webp)$/.test(file.type)
              ) {
                const id = draft.id;
                const reader = new FileReader();
                reader.onload = () =>
                  setDraft((d) =>
                    d?.id === id ? { ...d, receipt: String(reader.result) } : d,
                  );
                reader.readAsDataURL(file);
              }
              setMessage("구매일·물건 이름·보증기간을 확인해 주세요.");
            }}
          />
          <TextInput
            label="물건 이름"
            value={draft.name}
            onChange={(name) => patch({ name })}
            maxLength={200}
          />
          <div className="ev-grid">
            <TextInput
              label="구매일"
              type="date"
              value={draft.purchased}
              onChange={(purchased) => patch({ purchased })}
            />
            <NumberInput
              label="안내받은 보증 개월"
              value={months}
              onChange={setMonths}
              integer
            />
            <button
              className="tk-btn ghost"
              disabled={
                !validDate(draft.purchased) ||
                !months ||
                !addMonths(draft.purchased, +months)
              }
              onClick={() =>
                patch({ expires: addMonths(draft.purchased, +months) })
              }
            >
              구매일에서 종료일 계산
            </button>
            <TextInput
              label="보증 종료일 (직접 수정 가능)"
              type="date"
              value={draft.expires}
              onChange={(expires) => patch({ expires })}
            />
          </div>
          <TextInput
            label="구매처·AS 연락처"
            value={draft.store}
            onChange={(store) => patch({ store })}
            maxLength={200}
          />
          <TextArea
            label="모델명·보증 조건·메모"
            value={draft.memo}
            onChange={(memo) => patch({ memo })}
          />
          <FileDrop
            label="보관할 영수증 사진 (5MB 이하)"
            accept="image/png,image/jpeg,image/webp"
            onFiles={(files) => {
              const f = files[0];
              if (!f) return;
              if (
                f.size > 5 * 1024 * 1024 ||
                !/^image\/(png|jpeg|webp)$/.test(f.type)
              ) {
                setMessage("5MB 이하 JPG·PNG·WEBP를 선택하세요.");
                return;
              }
              const reader = new FileReader();
              reader.onload = () => patch({ receipt: String(reader.result) });
              reader.onerror = () => setMessage("영수증을 읽지 못했어요.");
              reader.readAsDataURL(f);
            }}
          />
          {draft.receipt && (
            <>
              <img
                src={draft.receipt}
                alt="보관할 영수증"
                className="ev-photo"
              />
              <button
                className="tk-btn ghost"
                onClick={() => patch({ receipt: undefined })}
              >
                첨부 빼기
              </button>
            </>
          )}
          <div className="ev-actions">
            <button className="tk-btn" disabled={busy} onClick={save}>
              저장
            </button>
            <button className="tk-btn ghost" onClick={() => setDraft(null)}>
              닫기
            </button>
          </div>
        </div>
      )}
      <div className="ev-grid">
        <TextInput label="물건 검색" value={query} onChange={setQuery} />
        <Select
          label="표시할 물건"
          value={filter}
          options={[
            { value: "all", label: "전체" },
            { value: "active", label: "보증기간 남음" },
            { value: "soon", label: "30일 안에 종료" },
            { value: "expired", label: "보증기간 지남" },
          ]}
          onChange={setFilter}
        />
      </div>
      <p role="status">{message}</p>
      <CollectionView items={visible} label="보증 기록" pageSize={8}>{pageItems=><ul className="ev-list ev-stack">
        {pageItems.map((i) => (
          <li className="ev-box ev-stack" key={i.id}>
            <h2>{i.name}</h2>
            <p>
              구매 {i.purchased} · 보증 종료 {i.expires} ·{" "}
              {i.expires < today
                ? "기간 지남"
                : Math.ceil(
                    (+new Date(i.expires + "T00:00:00") -
                      +new Date(today + "T00:00:00")) /
                      86400000,
                  ) + "일 남음"}
            </p>
            <p>{i.store}</p>
            {i.memo && <details className="tk-disclosure"><summary>메모 보기</summary><p className="tk-scroll-list" style={{ whiteSpace: "pre-wrap", padding:14 }}>{i.memo}</p></details>}
            <div className="ev-actions">
              <button
                className="tk-btn ghost"
                onClick={() => setDraft({ ...i })}
              >
                수정·영수증 보기
              </button>
              <button
                className="tk-btn ghost"
                onClick={() => {
                  const day = new Date(i.expires + "T00:00:00Z");
                  day.setUTCDate(day.getUTCDate() - 30);
                  const date = day.toISOString().slice(0, 10);
                  downloadFile(
                    calendar({
                      title: i.name + " 보증 종료 30일 전",
                      start: date,
                      end: date,
                      allDay: true,
                      location: "",
                      description: "보증 종료일: " + i.expires + "\n" + i.store,
                    }),
                    "보증기간-알림.ics",
                    "text/calendar;charset=utf-8",
                  );
                }}
              >
                종료 30일 전 캘린더 저장
              </button>
              <button
                className="tk-btn ghost"
                onClick={async () => {
                  if (
                    !window.confirm(
                      i.name +
                        " 기록을 삭제할까요? 백업이 없으면 복구할 수 없어요.",
                    )
                  )
                    return;
                  try {
                    await removeWarranty(i.id);
                    await refresh();
                  } catch {
                    setMessage("삭제하지 못했어요.");
                  }
                }}
              >
                삭제
              </button>
            </div>
          </li>
        ))}
      </ul>}</CollectionView>
    </section>
  );
}
