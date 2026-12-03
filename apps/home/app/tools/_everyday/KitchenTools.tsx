"use client";

import Link from "next/link";
import { useState } from "react";
import { formatNumber, parseNumber } from "@/lib/everyday/calculations";
import {
  ingredientText,
  mergeIngredients,
  pantryMatches,
  readIngredients,
  recipeExample,
} from "@/lib/everyday/kitchen";
import {
  Choices,
  CopyButton,
  NumberInput,
  Result,
  Select,
  TextArea,
  TextInput,
  useLocal,
} from "./shared";

import PhotoReader from "./PhotoReader";
import { CollectionView } from "../_components/Workspace";

export function RecipeServings() {
  const [source, setSource] = useLocal("recipe-input", recipeExample);
  const [from, setFrom] = useLocal("recipe-from", "2");
  const [to, setTo] = useLocal("recipe-to", "5");
  const before = parseNumber(from);
  const after = parseNumber(to);
  const ratio = before && after ? after / before : null;
  const output = ratio
    ? readIngredients(source).map((row) => ingredientText(row, ratio))
    : [];
  return (
    <section className="tk-panel ev-stack">
      <PhotoReader
        label="레시피 사진에서 재료 가져오기"
        onRead={(r) => setSource(r.text)}
      />
      <div className="ev-grid">
        <NumberInput label="기존 인분" value={from} onChange={setFrom} />
        <NumberInput label="만들 인분" value={to} onChange={setTo} />
      </div>
      <div className="ev-grid">
        <TextArea
          label="재료 목록"
          value={source}
          onChange={setSource}
          placeholder="쌀 300g"
        />
        <div className="ev-box ev-stack" aria-label="변환된 재료">
          <h2>
            {ratio
              ? "분량 " + formatNumber(ratio, 3) + "배"
              : "두 인분을 입력하세요"}
          </h2>
          <ul className="ev-list tk-scroll-list" tabIndex={0} aria-label="변환된 재료 목록">
            {output.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="ev-actions">
        <button
          type="button"
          className="tk-btn ghost"
          onClick={() => {
            setSource(recipeExample);
            setFrom("2");
            setTo("5");
          }}
        >
          예시 넣기
        </button>
        <CopyButton text={output.join("\n")} label="변환한 레시피 복사" />
        {output.length > 0 && (
          <Link
            className="tk-btn ghost"
            href={
              "/tools/kitchen-tools?view=shopping#recipe=" +
              encodeURIComponent(output.join("\n"))
            }
          >
            장보기로 보내기
          </Link>
        )}
      </div>
    </section>
  );
}

function ShoppingList({ imported }: { imported: string }) {
  const [text, setText] = useLocal("kitchen-shopping", "");
  const [checked, setChecked] = useLocal<string[]>("kitchen-shopping-checked", []);
  const [dismissed, setDismissed] = useState(false);
  const items = mergeIngredients(text);
  return <div className="ev-stack">
    {imported && !dismissed && <div className="ev-actions">
      <button className="tk-btn" type="button" onClick={() => {
        setText((previous) => [previous, imported].filter(Boolean).join("\n"));
        setDismissed(true);
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }}>변환한 레시피 가져오기</button>
    </div>}
    <TextArea label="재료 목록" value={text} onChange={setText} placeholder={"토마토 200g\n양파 1개\n토마토 0.3kg\n양파 2개"} />
    <div className="ev-actions"><button type="button" className="tk-btn ghost" onClick={() => setText("토마토 200g\n양파 1개\n토마토 0.3kg\n양파 2개")}>예시 넣기</button>
      <CopyButton text={items.filter((item) => !checked.includes(item)).join("\n")} label="남은 장보기 목록 복사" /></div>
    {items.length > 0 && <CollectionView items={items} label="장보기 목록" getText={item=>item}>{pageItems=><ul className="ev-list">
      {pageItems.map((item) => <li key={item}><label className="ev-check tk-check-item">
        <input type="checkbox" checked={checked.includes(item)} onChange={() => setChecked((previous) =>
          previous.includes(item) ? previous.filter((value) => value !== item) : [...previous, item])} /><span>{item}</span>
      </label></li>)}
    </ul>}</CollectionView>}
  </div>;
}

function Pantry() {
  const [text, setText] = useLocal("kitchen-pantry", "달걀, 밥, 김치, 두부");
  const matches = pantryMatches(text);
  return <div className="ev-stack">
    <TextInput label="있는 재료" value={text} onChange={setText} placeholder="달걀, 밥, 두부" maxLength={500} />
    {matches.length ? <ul className="ev-list ev-grid">
      {matches.map((menu) => <li className="ev-box" key={menu.name}><h3>{menu.name}</h3>
        <p className="ev-muted">{menu.missing.length ? "더 필요한 재료 · " + menu.missing.join(", ") : "입력한 재료로 만들 수 있어요"}</p></li>)}
    </ul> : <p className="ev-muted">달걀, 밥, 김치, 두부처럼 가지고 있는 재료를 입력하세요.</p>}
  </div>;
}

type FrozenItem = { id: string; name: string; quantity: string; date: string };
function Freezer() {
  const [items, setItems] = useLocal<FrozenItem[]>("kitchen-freezer", []);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState("");
  const today = new Date().toLocaleDateString("sv-SE");
  return <div className="ev-stack">
    <form className="ev-stack" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim() || items.length >= 150) return;
      setItems((previous) => [...previous, { id: crypto.randomUUID(), name: name.trim(), quantity: quantity.trim(), date: date || today }]);
      setName(""); setQuantity("");
    }}>
      <div className="ev-grid">
        <TextInput label="재료 이름" value={name} onChange={setName} maxLength={80} />
        <TextInput label="보관량" value={quantity} onChange={setQuantity} placeholder="예: 2팩" maxLength={30} />
        <TextInput label="냉동실에 넣은 날" type="date" value={date || today} onChange={setDate} />
      </div>
      <div className="ev-actions"><button className="tk-btn" disabled={!name.trim() || items.length >= 150}>냉동실에 추가</button>
        <CopyButton text={items.map((item) => [item.name, item.quantity, item.date].filter(Boolean).join(" · ")).join("\n")} label="냉동실 목록 복사" /></div>
    </form>
    <CollectionView items={[...items].sort((a,b)=>a.date.localeCompare(b.date))} label="냉동실 목록" getText={item=>[item.name,item.quantity,item.date].join(" ")} empty="아직 보관 중인 재료가 없어요.">{pageItems=><ul className="ev-list">{pageItems.map((item) => <li key={item.id} className="ev-box ev-actions">
      <strong>{item.name}</strong><span className="ev-muted">{[item.quantity, item.date].filter(Boolean).join(" · ")}</span>
      <button type="button" className="tk-btn ghost" onClick={() => setItems((previous) => previous.filter((row) => row.id !== item.id))}>꺼냈어요</button>
    </li>)}</ul>}</CollectionView>
  </div>;
}

const shapeOptions = [{ value: "round", label: "원형" }, { value: "rectangle", label: "사각" }] as const;
type Shape = typeof shapeOptions[number]["value"];
type Pan = { shape: Shape; width: string; height: string };

function PanSize() {
  const [source, setSource] = useState<Pan>({ shape: "round", width: "18", height: "" });
  const [target, setTarget] = useState<Pan>({ shape: "round", width: "21", height: "" });
  const [amount, setAmount] = useState("500");
  const area = (pan: Pan) => {
    const width = parseNumber(pan.width) ?? 0;
    return pan.shape === "round" ? Math.PI * width ** 2 / 4 : width * (parseNumber(pan.height) ?? 0);
  };
  const from = area(source);
  const to = area(target);
  const ratio = from && to ? to / from : null;
  const previous = parseNumber(amount);
  return <div className="ev-stack">
    <div className="ev-grid">{([{ label: "기존 틀", pan: source, set: setSource }, { label: "새 틀", pan: target, set: setTarget }]).map(({ label, pan, set }) =>
      <div className="ev-box ev-stack" key={label}><h3>{label}</h3>
        <Select label={label + " 모양"} value={pan.shape} onChange={(shape) => set({ ...pan, shape })} options={shapeOptions} />
        <NumberInput label={(pan.shape === "round" ? "지름" : "가로") + " (cm)"} value={pan.width} onChange={(width) => set({ ...pan, width })} />
        {pan.shape === "rectangle" && <NumberInput label="세로 (cm)" value={pan.height} onChange={(height) => set({ ...pan, height })} />}
      </div>)}</div>
    <NumberInput label="기존 반죽 (g)" value={amount} onChange={setAmount} />
    <Result label={ratio ? "새 반죽 양 · " + formatNumber(ratio, 3) + "배" : "새 반죽 양"} value={ratio && previous !== null ? formatNumber(ratio * previous) + "g" : "—"} />
    <p className="tk-note">안쪽 치수를 넣으세요. 같은 높이로 담을 때의 양을 면적으로 계산합니다.</p>
  </div>;
}

function Preparation() {
  const [target, setTarget] = useState("19:00");
  const [thaw, setThaw] = useState("0");
  const [rest, setRest] = useState("30");
  const [cook, setCook] = useState("45");
  const durations = [parseNumber(thaw), parseNumber(rest), parseNumber(cook)];
  const valid = /^\d{2}:\d{2}$/.test(target) && durations.every((value) => value !== null && Number.isInteger(value) && value <= 10_080);
  const [hour, minute] = target.split(":").map(Number);
  let point = hour * 60 + minute;
  const times = valid ? [...durations].reverse().map((duration) => {
    point -= duration ?? 0;
    const day = Math.floor(point / 1440);
    const minutes = ((point % 1440) + 1440) % 1440;
    return (day < 0 ? -day + "일 전 " : "") + [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, "0")).join(":");
  }).reverse() : [];
  return <div className="ev-stack"><div className="ev-grid">
    <TextInput label="먹을 시각" type="time" value={target} onChange={setTarget} />
    <NumberInput label="첫 단계 (분)" value={thaw} onChange={setThaw} integer />
    <NumberInput label="두 번째 단계 (분)" value={rest} onChange={setRest} integer />
    <NumberInput label="마지막 조리 (분)" value={cook} onChange={setCook} integer />
  </div><div className="tk-stats">{["준비 시작", "두 번째 단계 시작", "조리 시작"].map((label, index) => <Result key={label} label={label} value={times[index] ?? "—"} />)}</div>
    <p className="tk-note">직접 입력한 시간을 순서대로 더해 역산합니다. 건너뛸 단계에는 0분을 입력하세요.</p>
  </div>;
}

function Coffee() {
  const [grounds, setGrounds] = useState("20");
  const [water, setWater] = useState("320");
  const [ratio, setRatio] = useState("16");
  const [mode, setMode] = useState<"water" | "grounds">("water");
  const parsedRatio = parseNumber(ratio);
  const input = parseNumber(mode === "water" ? grounds : water);
  const result = input !== null && parsedRatio ? mode === "water" ? input * parsedRatio : input / parsedRatio : null;
  return <div className="ev-stack">
    <Choices label="커피 계산 기준" value={mode} options={[{ value: "water", label: "물 양 계산" }, { value: "grounds", label: "원두 양 계산" }]} onChange={setMode} />
    <div className="ev-grid">{mode === "water" ? <NumberInput label="원두 (g)" value={grounds} onChange={setGrounds} />
      : <NumberInput label="물 (g)" value={water} onChange={setWater} />}
      <NumberInput label="원두 1g당 물 (g)" value={ratio} onChange={setRatio} /></div>
    <Result label={mode === "water" ? "필요한 물" : "필요한 원두"} value={result === null ? "—" : formatNumber(result) + "g"} />
  </div>;
}

function Delivery() {
  const [total, setTotal] = useState("15000");
  const [minimum, setMinimum] = useState("18000");
  const [menu, setMenu] = useState("공깃밥 1000\n만두 3500\n감자튀김 4000");
  const cart = parseNumber(total);
  const threshold = parseNumber(minimum);
  const missing = cart === null || threshold === null ? null : Math.max(0, threshold - cart);
  const options = menu.split("\n").flatMap((line) => {
    const match = line.trim().match(/^(.+?)\s+([\d,]+)\s*원?$/);
    const price = match ? parseNumber(match[2]) : null;
    return match && price && price > 0 ? [{ name: match[1], price }] : [];
  }).slice(0, 60);
  const best = missing ? options.flatMap((option) => {
    const count = Math.ceil(missing / option.price);
    return [{ ...option, count, total: option.price * count }];
  }).sort((a, b) => a.total - b.total || a.count - b.count).slice(0, 3) : [];
  return <div className="ev-stack">
    <div className="ev-grid"><NumberInput label="현재 장바구니 (원)" value={total} onChange={setTotal} />
      <NumberInput label="최소 주문 금액 (원)" value={minimum} onChange={setMinimum} /></div>
    <Result label="더 담아야 할 금액" value={missing === null ? "—" : formatNumber(missing) + "원"} />
    <TextArea label="추가할 수 있는 메뉴와 가격 (선택)" value={menu} onChange={setMenu} placeholder="만두 3500" />
    <ul className="ev-list">{best.map((candidate, index) => <li className="ev-box" key={index}>
      {candidate.name} {candidate.count}개 · {formatNumber(candidate.total)}원
    </li>)}</ul>
  </div>;
}

function Lunch() {
  const days = ["월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"];
  const [menus, setMenus] = useLocal<string[]>("kitchen-lunch", days.map(() => ""));
  const [ingredients, setIngredients] = useLocal("kitchen-lunch-ingredients", "");
  const items = mergeIngredients(ingredients);
  const plan = days.map((day, index) => day + " " + (menus[index] || "—"));
  return <div className="ev-stack">
    <div className="ev-grid">{days.map((day, index) => <TextInput key={day} label={day} value={menus[index]} maxLength={120}
      onChange={(value) => setMenus((previous) => previous.map((item, itemIndex) => itemIndex === index ? value : item))} />)}</div>
    <TextArea label="공통으로 살 재료 (선택)" value={ingredients} onChange={setIngredients} placeholder="달걀 5개" />
    {items.length > 0 && <ul className="ev-list tk-scroll-list" tabIndex={0} aria-label="도시락 장보기 재료">{items.map((item) => <li key={item}>{item}</li>)}</ul>}
    <div className="ev-actions"><CopyButton label="도시락표 복사" text={[...plan, ...(items.length ? ["", "장보기", ...items] : [])].join("\n")} /></div>
  </div>;
}

function Containers() {
  const [total, setTotal] = useState("1200");
  const [capacity, setCapacity] = useState("450");
  const [fill, setFill] = useState("90");
  const volume = parseNumber(total);
  const container = parseNumber(capacity);
  const percentage = parseNumber(fill);
  const limit = container && percentage && percentage <= 100 ? container * percentage / 100 : null;
  return <div className="ev-stack"><div className="tk-row">
    <NumberInput label="전체 양 (mL)" value={total} onChange={setTotal} /><NumberInput label="용기 한 개 (mL)" value={capacity} onChange={setCapacity} />
    <NumberInput label="용기에 채울 비율 (%)" value={fill} onChange={setFill} />
  </div><Result label={limit ? "한 용기에 " + formatNumber(limit) + "mL씩" : "필요한 용기"} value={limit && volume !== null ? formatNumber(Math.ceil(volume / limit)) + "개" : "—"} />
    <p className="tk-note">용기에 채울 비율은 1–100% 사이를 입력하세요.</p>
  </div>;
}

const kitchenTabs = [
  { value: "shopping", label: "장보기 합치기" }, { value: "pantry", label: "재료로 메뉴 찾기" },
  { value: "freezer", label: "냉동실 목록" }, { value: "pan", label: "베이킹 틀" },
  { value: "prep", label: "요리 준비 시간" }, { value: "coffee", label: "커피 비율" },
  { value: "delivery", label: "최소 주문" }, { value: "lunch", label: "도시락표" }, { value: "containers", label: "보관 용기 수" },
] as const;
type KitchenTab = typeof kitchenTabs[number]["value"];
const kitchenPanels = { pantry: Pantry, freezer: Freezer, pan: PanSize, prep: Preparation, coffee: Coffee, delivery: Delivery, lunch: Lunch, containers: Containers };

export function KitchenTools({ initialTab, imported }: { initialTab?: string; imported: string }) {
  const [tab, setTab] = useState<KitchenTab>(kitchenTabs.find((item) => item.value === initialTab)?.value ?? "shopping");
  const Panel = tab === "shopping" ? null : kitchenPanels[tab];
  return <section className="tk-panel ev-stack">
    <div className="ev-tabs"><Choices label="요리 도구 선택" value={tab} options={kitchenTabs} onChange={setTab} /></div>
    <h2>{kitchenTabs.find((item) => item.value === tab)?.label}</h2>
    {Panel ? <Panel /> : <ShoppingList imported={imported} />}
    <Link href="/tools/recipe-servings">레시피 인분 바꾸기 →</Link>
  </section>;
}
