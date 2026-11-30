"use client";

import { useEffect, useRef, useState } from "react";
import { formatNumber, parseNumber, productUnits, quantityFromTitle, unitPrice, type ProductUnit } from "@/lib/everyday/calculations";
import { supportedProductLink, supportedStores } from "@/lib/everyday/product-sources";
import { CopyButton, Field, NumberInput, Result, Select, TextInput } from "./shared";

type Product = { url: string; name: string; price: string; amount: string; unit: ProductUnit; count: string; shipping: string; source: string; store: string };
const empty = (): Product => ({ url: "", name: "", price: "", amount: "", unit: "mL", count: "1", shipping: "", source: "", store: "" });
const unitOptions = productUnits.map((unit) => ({ value: unit, label: unit }));

export default function UnitPriceTool() {
  const [products, setProducts] = useState<[Product, Product]>(() => [empty(), empty()]);
  const [shipping, setShipping] = useState(false);
  const [pending, setPending] = useState([false, false]);
  const [messages, setMessages] = useState(["", ""]);
  const requests = useRef<[AbortController | null, AbortController | null]>([null, null]);
  const editVersion = useRef([[0, 0, 0], [0, 0, 0]]);
  useEffect(() => () => requests.current.forEach((request) => request?.abort()), []);

  function patch(index: number, props: Partial<Product>) {
    setProducts((previous) => previous.map((product, current) => index === current ? { ...product, ...props } : product) as [Product, Product]);
  }
  function updateMessage(index: number, message: string) { setMessages((previous) => previous.map((item, current) => index === current ? message : item)); }
  function updatePending(index: number, loading: boolean) { setPending((previous) => previous.map((item, current) => index === current ? loading : item)); }
  function updateUrl(index: number, url: string) {
    if (url === products[index].url) return;
    requests.current[index]?.abort();
    requests.current[index] = null;
    updatePending(index, false); updateMessage(index, "");
    patch(index, products[index].source ? { ...empty(), url } : { url });
  }
  function edit(index: number, group: 0 | 1 | 2, props: Partial<Product>) {
    editVersion.current[index][group]++;
    patch(index, props);
  }

  async function load(index: number, input: string) {
    requests.current[index]?.abort();
    requests.current[index] = null;
    if (!supportedProductLink(input)) { updatePending(index, false); updateMessage(index, "지원하는 상품 상세 링크를 넣거나 가격과 용량을 직접 입력하세요."); return; }
    const controller = new AbortController();
    const versions = [...editVersion.current[index]];
    requests.current[index] = controller;
    updatePending(index, true);
    updateMessage(index, "");
    try {
      const response = await fetch("/api/product-link", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: input }), signal: controller.signal,
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) { updateMessage(index, result.error ?? "상품 정보를 불러오지 못했어요."); return; }
      const quantity = result.quantity;
      const unchanged = (field: number) => versions[field] === editVersion.current[index][field];
      patch(index, {
        ...(unchanged(0) ? { name: result.title } : {}),
        ...(unchanged(1) ? { price: result.price === null ? "" : String(result.price) } : {}),
        ...(unchanged(2) ? { amount: quantity ? String(quantity.amount) : "", unit: quantity?.unit ?? "mL",
          count: quantity?.count !== null && quantity?.count !== undefined ? String(quantity.count) : "" } : {}),
        source: result.sourceUrl, store: result.store,
      });
      const notes = [result.price === null ? "가격 확인 필요" : "",
        !quantity || quantity.count === null ? "용량·묶음 수 확인 필요" : "",
        result.availability === "InStoreOnly" ? "매장 판매 상품" : ""].filter(Boolean);
      updateMessage(index, notes.length ? notes.join(" · ") : "가격과 분량을 불러왔어요. 옵션을 확인해 주세요.");
    } catch {
      if (!controller.signal.aborted) updateMessage(index, "지금 불러올 수 없어요. 상품 정보를 직접 입력할 수 있습니다.");
    } finally {
      if (requests.current[index] === controller) { requests.current[index] = null; updatePending(index, false); }
    }
  }

  function sample() {
    requests.current.forEach((request) => request?.abort());
    requests.current = [null, null];
    setMessages(["", ""]); setPending([false, false]); setShipping(false);
    setProducts([
      { ...empty(), name: "500mL 생수 6병", price: "12900", amount: "500", count: "6" },
      { ...empty(), name: "2L 생수 1병", price: "8900", amount: "2", unit: "L" },
    ]);
  }

  const results = products.map((product) => {
    const price = parseNumber(product.price);
    const amount = parseNumber(product.amount);
    const count = parseNumber(product.count);
    const fee = shipping ? parseNumber(product.shipping) : 0;
    return price !== null && amount && count && Number.isInteger(count) && fee !== null
      ? unitPrice(price, fee, amount, count, product.unit) : null;
  });
  const [first, second] = results;
  const sameUnit = first && second && first.label === second.label;
  const winner = sameUnit && first && second && Math.abs(first.amount - second.amount) > 1e-7 ? first.amount < second.amount ? 0 : 1 : null;

  return <section className="tk-panel ev-stack">
    <div className="ev-grid">{products.map((product, index) => <div className="ev-stack" key={index}>
      <Field label={"상품 " + (index === 0 ? "A" : "B") + " 링크"}>
        <input className="tk-input" inputMode="url" maxLength={2048} value={product.url} placeholder="https://"
          onChange={(event) => updateUrl(index, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !pending[index]) {
              event.preventDefault();
              void load(index, product.url);
            }
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData?.getData("text/plain").trim() ?? "";
            if (!/^https:\/\//i.test(pasted) || pasted.length > 2048) return;
            event.preventDefault();
            updateUrl(index, pasted);
            void load(index, pasted);
          }} />
      </Field>
      {(pending[index] || messages[index]) && <p className="ev-muted" role="status">{pending[index] ? "상품 정보 읽는 중…" : messages[index]}</p>}
      {product.source && <a href={product.source} target="_blank" rel="noopener noreferrer">상품 원문 · {product.store}</a>}
    </div>)}</div>
    <div className="ev-actions">
      <button type="button" className="tk-btn ghost" onClick={sample}>비교 예시 넣기</button>
      <button type="button" className="tk-btn" disabled={pending.some(Boolean) || products.every((product) => !product.url.trim())}
        onClick={() => products.forEach((product, index) => { if (product.url.trim()) void load(index, product.url); })}>입력한 상품 링크 불러오기</button>
    </div>
    <p className="tk-note">자동 불러오기 · {supportedStores.join(", ")} 상품 상세 링크. 다른 쇼핑몰은 가격과 분량을 직접 입력하세요.</p>
    <div aria-live="polite">{first && second && (sameUnit
      ? <Result label={shipping ? "배송비 포함 비교" : "상품 가격 기준 비교"} value={winner === null ? "단가가 같아요" :
        "상품 " + (winner === 0 ? "A" : "B") + "가 " + first.label + "당 " + formatNumber(Math.abs(first.amount - second.amount), 4) + "원 저렴"} />
      : <p className="tk-warn">같은 종류의 단위끼리 비교할 수 있어요. 예를 들어 mL와 L을 각각 선택하세요.</p>)}</div>
    {sameUnit && <div className="ev-actions"><CopyButton label="비교 결과 복사" text={products.map((product, index) =>
      (product.name || "상품 " + (index === 0 ? "A" : "B")) + " · " + results[index]?.label + "당 " + formatNumber(results[index]?.amount ?? 0) + "원").join("\n")} /></div>}
    <div className="ev-grid">{products.map((product, index) => <div className="ev-box ev-stack" key={index}>
      <h2>상품 {index === 0 ? "A" : "B"}</h2>
      <TextInput label="상품 이름 (선택)" value={product.name} onChange={(name) => edit(index, 0, { name })} maxLength={220} />
      <NumberInput label="묶음 전체 가격 (원)" value={product.price} onChange={(price) => edit(index, 1, { price })} />
      <div className="ev-grid">
        <NumberInput label="하나의 용량 또는 개수" value={product.amount} onChange={(amount) => edit(index, 2, { amount })} />
        <Select label="용량 단위" value={product.unit} options={unitOptions} onChange={(unit) => edit(index, 2, { unit })} />
      </div>
      <NumberInput label="묶음 수량" value={product.count} onChange={(count) => edit(index, 2, { count })} integer />
      {!product.count && product.amount && <div className="ev-actions"><button className="tk-btn ghost" type="button" onClick={() => edit(index, 2, { count: "1" })}>묶음 수량 1로 입력</button></div>}
      {product.name && (!product.amount || !product.count) && !product.source && quantityFromTitle(product.name) &&
        <div className="ev-actions"><button className="tk-btn ghost" type="button" onClick={() => {
          const read = quantityFromTitle(product.name);
          if (read) edit(index, 2, { amount: String(read.amount), unit: read.unit, count: read.count === null ? product.count : String(read.count) });
        }}>상품명에서 분량 가져오기</button></div>}
      {shipping && <NumberInput label="이 상품 배송비 (원)" value={product.shipping} onChange={(value) => patch(index, { shipping: value })} placeholder="무료는 0" />}
      <Result label={results[index] ? results[index].label + " 단가" : "단가"} value={results[index] ? formatNumber(results[index].amount) + "원" : "—"} />
    </div>)}</div>
    <label className="ev-check"><input type="checkbox" checked={shipping} onChange={(event) => setShipping(event.target.checked)} />배송비까지 비교</label>
  </section>;
}
