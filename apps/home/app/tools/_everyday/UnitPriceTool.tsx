"use client";
import { useEffect, useRef, useState } from "react";
import {
  formatNumber,
  parseNumber,
  productUnits,
  quantityFromTitle,
  unitPrice,
} from "@/lib/everyday/calculations";
import {
  supportedProductLink,
  supportedStores,
} from "@/lib/everyday/product-sources";
import {
  CopyButton,
  NumberInput,
  Result,
  Select,
  TextArea,
  TextInput,
} from "./shared";
import PhotoReader from "./PhotoReader";
import SavedWork from "../_components/SavedWork";
import { isPriceDraft, type ProductDraft } from "@/lib/everyday/saved-work";
type Product = ProductDraft;
const empty = (id: string): Product => ({
  id,
  url: "",
  name: "",
  price: "",
  amount: "",
  unit: "mL",
  count: "1",
  shipping: "0",
  source: "",
  store: "",
  promo: "none",
  photo: "",
});
export default function UnitPriceTool() {
  const [products, setProducts] = useState<Product[]>([empty("A"), empty("B")]),
    [shipping, setShipping] = useState(false),
    [messages, setMessages] = useState<Record<string, string>>({}),
    [pending, setPending] = useState<Record<string, boolean>>({});
  const requests = useRef<Record<string, AbortController>>({});
  const versions = useRef<Record<string, number>>({});
  const [restoreVersion, setRestoreVersion] = useState(0);
  useEffect(
    () => () => Object.values(requests.current).forEach((c) => c.abort()),
    [],
  );
  const patch = (id: string, props: Partial<Product>, manual = true) => {
    if (manual) versions.current[id] = (versions.current[id] || 0) + 1;
    setProducts((old) =>
      old.map((p) => (p.id === id ? { ...p, ...props } : p)),
    );
  };
  function changeUrl(p: Product, url: string) {
    requests.current[p.id]?.abort();
    setPending((old) => ({ ...old, [p.id]: false }));
    setMessages((old) => ({ ...old, [p.id]: "" }));
    patch(p.id, p.source ? { ...empty(p.id), url } : { url });
  }
  async function load(p: Product) {
    requests.current[p.id]?.abort();
    if (!supportedProductLink(p.url)) {
      setMessages((old) => ({
        ...old,
        [p.id]: "지원하는 상품 상세 링크를 넣거나 가격을 직접 입력하세요.",
      }));
      return;
    }
    const controller = new AbortController();
    requests.current[p.id] = controller;
    const version = versions.current[p.id] || 0;
    setPending((old) => ({ ...old, [p.id]: true }));
    try {
      const response = await fetch("/api/product-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: p.url }),
        signal: controller.signal,
      });
      const r = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(r.error || "상품을 읽지 못했어요.");
      if (version !== (versions.current[p.id] || 0)) {
        setMessages((old) => ({
          ...old,
          [p.id]:
            "입력 내용이 바뀌어 가져온 값을 덮어쓰지 않았어요. 다시 불러올 수 있습니다.",
        }));
        return;
      }
      patch(
        p.id,
        {
          name: r.title,
          price: r.price === null ? "" : String(r.price),
          amount: r.quantity ? String(r.quantity.amount) : "",
          unit: r.quantity?.unit || "mL",
          count: r.quantity?.count == null ? "" : String(r.quantity.count),
          source: r.sourceUrl,
          store: r.store,
        },
        false,
      );
      setMessages((old) => ({
        ...old,
        [p.id]: "불러온 가격·용량·묶음 수와 옵션을 확인하세요.",
      }));
    } catch (e) {
      if (!controller.signal.aborted)
        setMessages((old) => ({ ...old, [p.id]: (e as Error).message }));
    } finally {
      if (requests.current[p.id] === controller) {
        delete requests.current[p.id];
        setPending((old) => ({ ...old, [p.id]: false }));
      }
    }
  }
  const results = products.map((p) => {
    const price = parseNumber(p.price),
      amount = parseNumber(p.amount),
      paid = parseNumber(p.count),
      fee = shipping ? parseNumber(p.shipping) : 0;
    const extra =
      paid && p.promo !== "none"
        ? Math.floor(paid / (p.promo === "1+1" ? 1 : 2))
        : 0;
    const count = paid ? paid + extra : 0;
    return price !== null &&
      amount &&
      paid &&
      Number.isInteger(paid) &&
      fee !== null
      ? { ...unitPrice(price, fee, amount, count, p.unit), count }
      : null;
  });
  const groups = [...new Set(results.flatMap((r) => (r ? [r.label] : [])))];
  const exportText = products
    .map((p, i) =>
      results[i]
        ? `${p.name || "상품 " + (i + 1)} · ${results[i]!.label}당 ${formatNumber(results[i]!.amount)}원 · 총 ${results[i]!.count}개`
        : "",
    )
    .filter(Boolean)
    .join("\n");
  return (
    <section className="tk-panel ev-stack">
      <SavedWork tool="unit-price" label="상품 비교" value={{ products, shipping }} validate={isPriceDraft} onLoad={v => {
        Object.values(requests.current).forEach(c => c.abort()); requests.current = {};
        versions.current = {}; setPending({}); setMessages({}); setProducts(v.products); setShipping(v.shipping); setRestoreVersion(n => n + 1);
      }} />
      <p className="tk-note">저장한 가격은 저장 당시 값입니다. 구매 전 현재 가격과 옵션을 확인하세요.</p>
      <div className="ev-actions">
        <button
          className="tk-btn"
          disabled={products.length >= 10}
          onClick={() =>
            setProducts((old) => [...old, empty(crypto.randomUUID())])
          }
        >
          상품 추가 ({products.length}/10)
        </button>
        <button
          className="tk-btn ghost"
          onClick={() => {
            Object.values(requests.current).forEach((c) => c.abort());
            setPending({});
            setProducts([
              {
                ...empty("A"),
                name: "500mL 생수 6병",
                price: "3600",
                amount: "500",
                count: "6",
              },
              {
                ...empty("B"),
                name: "2L 생수 1병",
                price: "1200",
                amount: "2",
                unit: "L",
              },
              {
                ...empty("C"),
                name: "500mL 생수 1+1",
                price: "1000",
                amount: "500",
                promo: "1+1",
              },
            ]);
          }}
        >
          비교 예시
        </button>
        <CopyButton label="비교 결과 복사" text={exportText} />
      </div>
      <label className="ev-check">
        <input
          type="checkbox"
          checked={shipping}
          onChange={(e) => setShipping(e.target.checked)}
        />
        배송비 포함
      </label>
      <p className="tk-note">
        자동 링크: {supportedStores.join(", ")}. 다른 쇼핑몰도 가격표 사진이나
        직접 입력으로 비교할 수 있어요.
      </p>
      <div className="ev-stack" aria-live="polite">
        {groups.map((group) => {
          const valid = results
            .map((r, i) => ({ r, i }))
            .filter((x) => x.r?.label === group)
            .sort((a, b) => a.r!.amount - b.r!.amount);
          if (valid.length < 2)
            return (
              <p key={group}>
                {group} 상품은 비교할 상품을 하나 더 입력하세요.
              </p>
            );
          const best = valid[0];
          const ties = valid.filter(
            (v) => Math.abs(v.r!.amount - best.r!.amount) < 1e-7,
          );
          return (
            <Result
              key={group}
              label={group + " 기준 최저 단가"}
              value={
                ties
                  .map((t) => products[t.i].name || "상품 " + (t.i + 1))
                  .join(" · ") +
                " — " +
                formatNumber(best.r!.amount) +
                "원"
              }
            />
          );
        })}
      </div>
      <div className="ev-grid">
        {products.map((p, i) => (
          <details className="tk-disclosure tk-product-card" open={i<2} key={`${p.id}:${restoreVersion}`}>
            <summary><span>상품 {i + 1} · {p.name || "상품 정보 입력"}</span><small>{results[i] ? formatNumber(results[i]!.amount)+"원 / "+results[i]!.label : "가격·용량을 입력하세요"}</small></summary>
            <div className="ev-stack">
            <div className="ev-actions">
              <h2>상품 {i + 1}</h2>
              {products.length > 2 && (
                <button
                  className="tk-btn ghost"
                  aria-label={`상품 ${i + 1} 삭제`}
                  onClick={() => {
                    requests.current[p.id]?.abort();
                    delete requests.current[p.id];
                    setPending((old) => ({ ...old, [p.id]: false }));
                    setProducts((old) => old.filter((x) => x.id !== p.id));
                  }}
                >
                  빼기
                </button>
              )}
            </div>
            <TextInput
              label="상품 링크 (선택)"
              type="url"
              maxLength={2_000}
              value={p.url}
              onChange={(url) => changeUrl(p, url)}
            />
            <button
              className="tk-btn ghost"
              disabled={pending[p.id] || !p.url.trim()}
              onClick={() => load(p)}
            >
              링크에서 가져오기
            </button>
            {p.source && (
              <a href={p.source} target="_blank" rel="noopener noreferrer">
                상품 원문 · {p.store}
              </a>
            )}
            <p role="status">
              {pending[p.id] ? "상품 읽는 중…" : messages[p.id]}
            </p>
            <details>
              <summary>가격표 사진으로 입력</summary>
              <PhotoReader
                label={`상품 ${i + 1} 가격표 사진`}
                onRead={(r) => patch(p.id, { photo: r.text })}
              />
              {p.photo && (
                <>
                  <TextArea
                    label="읽어온 가격표 (수정 가능)"
                    value={p.photo}
                    onChange={(photo) => patch(p.id, { photo })}
                  />
                  <button
                    className="tk-btn ghost"
                    onClick={() => {
                      const q = quantityFromTitle(p.photo.replace(/\n/g, " "));
                      const prices = [...p.photo.matchAll(/([\d,]+)\s*원/g)];
                      const price =
                        prices.length === 1
                          ? prices[0][1].replace(/,/g, "")
                          : "";
                      patch(p.id, {
                        name: p.photo.split("\n")[0],
                        ...(q
                          ? {
                              amount: String(q.amount),
                              unit: q.unit,
                              count: q.count === null ? "" : String(q.count),
                            }
                          : {}),
                        ...(price ? { price } : {}),
                      });
                      setMessages((old) => ({
                        ...old,
                        [p.id]:
                          prices.length > 1
                            ? "가격이 여러 개예요. 적용할 결제 가격을 직접 입력하세요."
                            : "가져온 이름·용량·가격을 확인하세요.",
                      }));
                    }}
                  >
                    확인한 내용 입력칸에 반영
                  </button>
                </>
              )}
            </details>
            <TextInput
              label="상품 이름"
              value={p.name}
              onChange={(name) => patch(p.id, { name })}
              maxLength={220}
            />
            <NumberInput
              label="결제할 전체 상품 금액 (원)"
              value={p.price}
              onChange={(price) => patch(p.id, { price })}
            />
            <div className="ev-grid">
              <NumberInput
                label="하나의 용량·개수"
                value={p.amount}
                onChange={(amount) => patch(p.id, { amount })}
              />
              <Select
                label="단위"
                value={p.unit}
                onChange={(unit) => patch(p.id, { unit })}
                options={productUnits.map((value) => ({ value, label: value }))}
              />
            </div>
            <NumberInput
              label="돈을 내는 수량 (증정 제외)"
              value={p.count}
              onChange={(count) => patch(p.id, { count })}
              integer
            />
            <Select
              label="증정 행사"
              value={p.promo}
              onChange={(promo) => patch(p.id, { promo })}
              options={[
                { value: "none", label: "없음" },
                { value: "1+1", label: "1+1 (1개 결제마다 1개 증정)" },
                { value: "2+1", label: "2+1 (2개 결제마다 1개 증정)" },
              ]}
            />
            {p.promo !== "none" && (
              <p className="tk-note">
                입력한 수량만큼 돈을 내고 받는 증정품을 더합니다. 금액은 실제
                결제할 총액을 입력하세요.
              </p>
            )}
            {shipping && (
              <NumberInput
                label="배송비 (원)"
                value={p.shipping}
                onChange={(shipping) => patch(p.id, { shipping })}
              />
            )}
            <Result
              label={
                results[i]
                  ? results[i]!.label +
                    " 단가 · 증정 포함 " +
                    results[i]!.count +
                    "개"
                  : "단가"
              }
              value={
                results[i]
                  ? formatNumber(results[i]!.amount) + "원"
                  : "가격·용량·수량 입력"
              }
            />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
