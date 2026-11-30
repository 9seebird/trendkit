"use client";

import { useState } from "react";
import { formatNumber, gcd, parseNumber, simplify } from "@/lib/everyday/calculations";
import { Choices, NumberInput, Result } from "./shared";

const discountModes = [
  { value: "rate", label: "할인율 구하기" }, { value: "sale", label: "판매가 구하기" }, { value: "original", label: "정가 구하기" },
] as const;
type DiscountMode = typeof discountModes[number]["value"];

export function DiscountRate() {
  const [mode, setMode] = useState<DiscountMode>("rate");
  const [original, setOriginal] = useState("30000");
  const [sale, setSale] = useState("24000");
  const [percent, setPercent] = useState("20");
  const originalValue = parseNumber(original);
  const saleValue = parseNumber(sale);
  const percentValue = parseNumber(percent);
  const validPercent = percentValue !== null && percentValue <= 100;
  const rate = mode === "rate" && originalValue && saleValue !== null ? (originalValue - saleValue) / originalValue * 100 : null;
  const computedOriginal = mode === "original" && validPercent && percentValue < 100 && saleValue !== null ? saleValue / (1 - percentValue / 100) : null;
  const computedSale = mode === "sale" && validPercent && originalValue !== null ? originalValue * (1 - percentValue / 100) : null;
  const savings = mode === "rate" && rate !== null && originalValue !== null && saleValue !== null ? originalValue - saleValue
    : computedSale !== null && originalValue !== null ? originalValue - computedSale
    : computedOriginal !== null && saleValue !== null ? computedOriginal - saleValue : null;
  const computedPrice = computedOriginal ?? computedSale;
  return <section className="tk-panel ev-stack">
    <Choices label="계산할 값" value={mode} options={discountModes} onChange={setMode} />
    <div className="ev-grid">
      {mode !== "original" && <NumberInput label="정가 (원)" value={original} onChange={setOriginal} />}
      {mode !== "sale" && <NumberInput label="판매가 (원)" value={sale} onChange={setSale} />}
      {mode !== "rate" && <NumberInput label="할인율 (%)" value={percent} onChange={setPercent} />}
    </div>
    <div className="tk-stats" aria-live="polite">
      {mode === "rate" ? <Result label={rate !== null && rate < 0 ? "가격 상승률" : "할인율"} value={rate === null ? "—" : formatNumber(Math.abs(rate)) + "%"} />
        : <Result label={mode === "original" ? "할인 전 정가" : "할인 뒤 판매가"} value={computedPrice === null ? "—" : formatNumber(Math.round(computedPrice)) + "원"} />}
      <Result label={savings !== null && savings < 0 ? "늘어난 금액" : "아낀 금액"} value={savings === null ? "—" : formatNumber(Math.round(Math.abs(savings))) + "원"} />
    </div>
    {mode === "original" && percentValue === 100 && <p className="tk-warn">100% 할인 가격만으로는 정가를 구할 수 없어요.</p>}
    {mode !== "rate" && percentValue !== null && percentValue > 100 && <p className="tk-warn">할인율은 0–100%를 입력하세요.</p>}
    {mode === "rate" && originalValue === 0 && <p className="tk-warn">할인율을 계산하려면 정가가 0원보다 커야 해요.</p>}
  </section>;
}

const operations = [
  { value: "compare", label: "크기 비교" }, { value: "add", label: "+" }, { value: "subtract", label: "−" },
  { value: "multiply", label: "×" }, { value: "divide", label: "÷" },
] as const;
type Operation = typeof operations[number]["value"];

function FractionBars({ name, top, bottom, tone }: { name: string; top: number; bottom: number; tone: string }) {
  const total = Math.abs(top);
  const wholeCount = Math.max(1, Math.min(6, Math.ceil(total / bottom)));
  return <div className="ev-fractions" role="img" aria-label={name + " " + top + "/" + bottom}>
    <p>{name} · <strong>{top}/{bottom}</strong></p>
    {Array.from({ length: wholeCount }, (_, index) => {
      const filled = Math.max(0, Math.min(bottom, total - index * bottom));
      return <svg key={index} className="ev-fraction-bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <rect width="100" height="8" fill="var(--bg-muted)" />
        <rect width={100 * filled / bottom} height="8" fill={tone} />
        {bottom <= 36 && Array.from({ length: bottom - 1 }, (_, line) => <line key={line} x1={100 * (line + 1) / bottom}
          x2={100 * (line + 1) / bottom} y1="0" y2="8" stroke="var(--bg-surface)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
      </svg>;
    })}
    {total > bottom * 6 && <small className="ev-muted">처음 6개의 막대를 표시합니다</small>}
  </div>;
}

export function FractionTool() {
  const [operation, setOperation] = useState<Operation>("compare");
  const [values, setValues] = useState(["1", "3", "1", "4"]);
  function update(index: number, value: string) { setValues((previous) => previous.map((item, itemIndex) => itemIndex === index ? value : item)); }
  const parsed = values.map(parseNumber);
  const valid = parsed.every((value, index) => value !== null && Number.isInteger(value) && value <= 999 && (index % 2 === 0 || value > 0));
  const [a, b, c, d] = valid ? parsed as number[] : [0, 1, 0, 1];
  const common = b * d / gcd(b, d);
  const sameA = a * common / b;
  const sameB = c * common / d;
  const canDivide = operation !== "divide" || c !== 0;
  const result = simplify(operation === "multiply" ? a * c : operation === "divide" ? a * d :
    operation === "subtract" ? sameA - sameB : sameA + sameB, operation === "multiply" ? b * d : operation === "divide" ? b * (c || 1) : common);
  const operationLabel = operations.find((item) => item.value === operation)?.label;
  const compareSign = sameA === sameB ? "=" : sameA > sameB ? ">" : "<";
  return <section className="tk-panel ev-stack">
    <Choices label="분수 연산" value={operation} options={operations} onChange={setOperation} />
    <div className="ev-grid ev-fraction-inputs">
      {["첫 번째 분수", "두 번째 분수"].map((name, index) => <div className="ev-box ev-stack" key={name}>
        <h2>{name}</h2><div className="ev-grid ev-fraction-inputs">
          <NumberInput label="분자" accessibleLabel={name + " 분자"} value={values[index * 2]} onChange={(value) => update(index * 2, value)} integer />
          <NumberInput label="분모" accessibleLabel={name + " 분모"} value={values[index * 2 + 1]} onChange={(value) => update(index * 2 + 1, value)} integer />
        </div>
      </div>)}
    </div>
    {!valid ? <p className="tk-warn">분자는 0–999, 분모는 1–999의 정수를 입력하세요.</p> : <>
      <div className="ev-grid">
        <FractionBars name="첫 번째 분수" top={a} bottom={b} tone="#2563eb" />
        <FractionBars name="두 번째 분수" top={c} bottom={d} tone="#a855f7" />
      </div>
      <div aria-live="polite">
        {!canDivide ? <p className="tk-warn">0으로 나눌 수 없어요.</p> : operation === "compare"
          ? <Result label={sameA + "/" + common + " " + compareSign + " " + sameB + "/" + common + " (통분)"} value={a + "/" + b + " " + compareSign + " " + c + "/" + d} />
          : <Result label={a + "/" + b + " " + operationLabel + " " + c + "/" + d} value={result.denominator === 1 ? result.numerator : result.numerator + "/" + result.denominator} />}
      </div>
      {["add", "subtract"].includes(operation) && <p className="ev-muted">통분 · {sameA}/{common} {operationLabel} {sameB}/{common}</p>}
      {operation !== "compare" && canDivide && <FractionBars name="계산 결과" top={result.numerator} bottom={result.denominator} tone="#16a34a" />}
    </>}
  </section>;
}
