"use client";

import { useState } from "react";
import { CollectionView } from "../_components/Workspace";
import ResultImage from "../_components/ResultImage";
import SavedWork from "../_components/SavedWork";
import { isBillDraft } from "@/lib/everyday/saved-work";
import {
  makeTeams,
  parseEntries,
  shuffled,
  splitBill,
  textCsv,
  type BillExpense,
  type BillPerson,
} from "@/lib/everyday/quick-tools";
import { trackTool } from "@/lib/tool-activity";
import {
  Choices,
  CopyButton,
  downloadFile,
  NumberInput,
  TextArea,
} from "./shared";

export function RandomPicker() {
  const [text, setText] = useState(""),
    [mode, setMode] = useState<"draw" | "order" | "teams">("draw"),
    [count, setCount] = useState("1");
  const [dedup, setDedup] = useState(true),
    [exclude, setExclude] = useState(true),
    [excluded, setExcluded] = useState<string[]>([]);
  const [groups, setGroups] = useState<string[][]>([]),
    [history, setHistory] = useState<string[]>([]),
    [error, setError] = useState("");
  const labels = groups
    .map(
      (group, i) =>
        `${mode === "teams" ? `${i + 1}팀` : mode === "order" ? "발표 순서" : "추첨 결과"}\n${group.map((name, n) => `${n + 1}. ${name}`).join("\n")}`,
    )
    .join("\n\n");
  function run() {
    try {
      const all = parseEntries(text, dedup),
        entries =
          mode === "draw" && exclude
            ? all.filter((name) => !excluded.includes(name))
            : all;
      const n = Number(count);
      if (!entries.length)
        throw new Error(
          all.length
            ? "모든 항목이 이미 당첨됐어요. 이전 당첨자 제외를 초기화하세요."
            : "한 줄에 한 항목씩 입력하세요.",
        );
      if (
        mode !== "order" &&
        (!Number.isInteger(n) || n < 1 || n > entries.length)
      )
        throw new Error(`1~${entries.length} 사이의 정수를 입력하세요.`);
      const result =
        mode === "teams"
          ? makeTeams(entries, n)
          : [
              mode === "order"
                ? shuffled(entries)
                : shuffled(entries).slice(0, n),
            ];
      setGroups(result);
      setError("");
      if (mode === "draw") {
        if (exclude) setExcluded([...new Set([...excluded, ...result[0]])]);
        setHistory((h) => [result[0].join(", "), ...h].slice(0, 10));
      }
      trackTool("complete", "random-picker");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="tk-panel quick-panel">
      <Choices
        label="추첨 방식"
        value={mode}
        options={[
          { value: "draw", label: "당첨자 뽑기" },
          { value: "order", label: "순서 섞기" },
          { value: "teams", label: "팀 나누기" },
        ]}
        onChange={(v) => {
          setMode(v);
          setGroups([]);
          setError("");
        }}
      />
      <TextArea
        label="이름·항목 목록"
        value={text}
        maxLength={100_000}
        onChange={(v) => {
          setText(v);
          setGroups([]);
          setExcluded([]);
          setHistory([]);
        }}
        placeholder="한 줄에 한 항목씩\n김하늘\n이바다\n박나무"
      />
      <div className="quick-options">
        <label className="quick-check">
          <input
            type="checkbox"
            checked={dedup}
            onChange={(e) => {
              setDedup(e.target.checked);
              setGroups([]);
            }}
          />
          같은 이름 합치기
        </label>
        {mode === "draw" && (
          <label className="quick-check">
            <input
              type="checkbox"
              checked={exclude}
              onChange={(e) => setExclude(e.target.checked)}
            />
            이전 당첨자 이름 제외
          </label>
        )}
      </div>
      {mode !== "order" && (
        <NumberInput
          label={mode === "teams" ? "나눌 팀 수" : "뽑을 인원·항목 수"}
          value={count}
          onChange={(v) => {
            setCount(v);
            setGroups([]);
          }}
          integer
        />
      )}
      <div className="ev-actions">
        <button className="tk-btn" type="button" onClick={run}>
          {mode === "teams"
            ? "팀 나누기"
            : mode === "order"
              ? "순서 섞기"
              : "추첨하기"}
        </button>
        <button
          className="tk-btn ghost"
          type="button"
          onClick={() => {
            setText("김하늘\n이바다\n박나무\n정다온\n오가람\n최여름");
            setGroups([]);
            setExcluded([]);
            setHistory([]);
          }}
        >
          예시 넣기
        </button>
        {excluded.length > 0 && (
          <button
            className="tk-btn ghost"
            type="button"
            onClick={() => {
              setExcluded([]);
              setHistory([]);
            }}
          >
            이전 당첨자 제외 초기화 ({excluded.length})
          </button>
        )}
      </div>
      {error && (
        <p className="tk-warn" role="alert">
          {error}
        </p>
      )}
      {groups.length > 0 && (
        <section className="quick-result" aria-live="polite">
          <h2>
            {mode === "teams"
              ? "팀 구성"
              : mode === "order"
                ? "발표 순서"
                : "당첨 결과"}
          </h2>
          {mode === "teams" ? (
            <CollectionView
              items={groups.map((entries, i) => ({ entries, i }))}
              label="팀"
              pageSize={6}
              getText={(team) => `${team.i + 1}팀 ${team.entries.join(" ")}`}
            >
              {(pageTeams) => (
                <div className="quick-team-grid">
                  {pageTeams.map(({ entries, i }) => (
                    <div className="ev-box" key={i}>
                      <h3>
                        {i + 1}팀 · {entries.length}명
                      </h3>
                      <ol>
                        {entries.map((name, n) => (
                          <li key={n}>{name}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              )}
            </CollectionView>
          ) : (
            <CollectionView
              items={(groups[0] || []).map((name, position) => ({
                name,
                position,
              }))}
              label="추첨 결과"
              getText={(entry) => entry.name}
              pageSize={12}
            >
              {(entries) => (
                <ol className="quick-draw-results">
                  {entries.map((entry) => (
                    <li key={entry.position} value={entry.position + 1}>
                      {entry.name}
                    </li>
                  ))}
                </ol>
              )}
            </CollectionView>
          )}

          <div className="ev-actions">
            <CopyButton text={labels} label="결과 복사" />
            <ResultImage filename="random-result" sheet={{
              title: mode === "teams" ? "팀 나누기 결과" : mode === "order" ? "발표 순서" : "추첨 결과",
              subtitle: `전체 ${groups.reduce((n, g) => n + g.length, 0)}개${mode === "teams" ? ` · ${groups.length}팀` : ""}`,
              sections: groups.map((g, i) => ({ heading: mode === "teams" ? `${i + 1}팀 · ${g.length}명` : undefined, rows: g.map((text, n) => ({ text: `${n + 1}. ${text}` })) })),
            }} />
            <button
              className="tk-btn ghost"
              type="button"
              onClick={() =>
                downloadFile(
                  textCsv([
                    [mode === "teams" ? "팀" : "순서", "이름·항목"],
                    ...groups.flatMap((g, i) =>
                      g.map((name, n) => [
                        mode === "teams" ? i + 1 : n + 1,
                        name,
                      ]),
                    ),
                  ]),
                  "random-result.csv",
                  "text/csv;charset=utf-8",
                )
              }
            >
              CSV 저장
            </button>
          </div>
        </section>
      )}
      {history.length > 0 && (
        <details className="tk-disclosure">
          <summary>이번 화면의 최근 추첨 {history.length}회</summary>
          <ol className="tk-scroll-list">
            {history.map((row, i) => (
              <li key={i}>{row}</li>
            ))}
          </ol>
        </details>
      )}
      <p className="tk-note">
        브라우저의 난수 생성 기능으로 섞습니다. 목록과 결과는 서버로 보내지
        않으며, 창을 닫으면 사라집니다. 팀별 인원 차이는 최대 한 명입니다.
      </p>
    </div>
  );
}

type ExpenseDraft = Omit<BillExpense, "amount"> & { amount: string };
const initialPeople: BillPerson[] = [
  { id: "p1", name: "참여자 1" },
  { id: "p2", name: "참여자 2" },
  { id: "p3", name: "참여자 3" },
];
const money = (n: number) => n.toLocaleString("ko-KR") + "원";
export function SplitBill() {
  const [people, setPeople] = useState<BillPerson[]>(initialPeople);
  const [expenses, setExpenses] = useState<ExpenseDraft[]>([
    {
      id: "e1",
      title: "식사",
      amount: "",
      payer: "p1",
      members: initialPeople.map((p) => p.id),
    },
  ]);
  const [result, setResult] = useState<ReturnType<typeof splitBill> | null>(
      null,
    ),
    [error, setError] = useState("");
  const [expandedExpense, setExpandedExpense] = useState("e1");
  const name = (id: string) =>
    people.find((p) => p.id === id)?.name || "참여자";
  const report = result
    ? [
        `총 지출 ${money(result.total)}`,
        "",
        ...result.rows.map(
          (p) => `${p.name}: 부담 ${money(p.share)} / 결제 ${money(p.paid)}`,
        ),
        "",
        "송금 안내",
        ...result.transfers.map(
          (t) => `${name(t.from)} → ${name(t.to)} ${money(t.amount)}`,
        ),
      ].join("\n")
    : "";
  function editExpense(id: string, patch: Partial<ExpenseDraft>) {
    setExpenses((v) => v.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    setResult(null);
  }
  function addPerson() {
    if (people.length >= 30) return;
    const id = crypto.randomUUID(),
      next = [...people, { id, name: `참여자 ${people.length + 1}` }];
    setExpenses((v) =>
      v.map((e) =>
        e.members.length === people.length &&
        people.every((p) => e.members.includes(p.id))
          ? { ...e, members: [...e.members, id] }
          : e,
      ),
    );
    setPeople(next);
    setResult(null);
  }
  function removePerson(id: string) {
    if (people.length <= 2) return;
    setPeople(people.filter((p) => p.id !== id));
    setExpenses((v) =>
      v.map((e) => ({
        ...e,
        payer: e.payer === id ? "" : e.payer,
        members: e.members.filter((member) => member !== id),
      })),
    );
    setResult(null);
  }
  function run() {
    try {
      if (new Set(people.map((p) => p.name.trim())).size !== people.length)
        throw new Error(
          "동명이인은 구분할 수 있도록 이름 뒤에 표시를 붙여주세요.",
        );
      const values = expenses.map((e) => ({
        ...e,
        amount: /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(e.amount.trim())
          ? Number(e.amount.replace(/,/g, ""))
          : NaN,
      }));
      setResult(splitBill(people, values));
      setError("");
      trackTool("complete", "split-bill");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="tk-panel quick-panel">
      <SavedWork tool="split-bill" label="모임 정산" value={{ people, expenses }} validate={isBillDraft} onLoad={v => {
        setPeople(v.people); setExpenses(v.expenses); setResult(null); setError(""); setExpandedExpense(v.expenses[0].id);
      }} />
      <section>
        <h2>함께 나눌 사람</h2>
        <div className="quick-people">
          {people.map((person, i) => (
            <div className="quick-person" key={person.id}>
              <input
                className="tk-input"
                aria-label={`참여자 ${i + 1} 이름`}
                value={person.name}
                maxLength={30}
                onChange={(e) => {
                  setPeople(
                    people.map((p) =>
                      p.id === person.id ? { ...p, name: e.target.value } : p,
                    ),
                  );
                  setResult(null);
                }}
              />
              <button
                className="tk-btn ghost"
                type="button"
                disabled={people.length <= 2}
                aria-label={`${person.name} 삭제`}
                onClick={() => removePerson(person.id)}
              >
                삭제
              </button>
            </div>
          ))}
        </div>
        <button
          className="tk-btn ghost"
          type="button"
          onClick={addPerson}
          disabled={people.length >= 30}
        >
          사람 추가
        </button>
      </section>
      <section>
        <h2>쓴 돈</h2>
        <div className="quick-expenses">
          {expenses.map((expense, i) => (
            <details
              className="tk-disclosure"
              key={expense.id}
              open={expandedExpense === expense.id}
              onToggle={(e) => {
                const open = e.currentTarget.open;
                setExpandedExpense((previous) =>
                  open ? expense.id : previous === expense.id ? "" : previous,
                );
              }}
            >
              <summary>
                <span>
                  지출 {i + 1} · {expense.title || "내용 입력"}
                </span>
                <small>
                  {expense.amount ? expense.amount + "원" : "금액 입력"}
                </small>
              </summary>
              <fieldset className="ev-box" aria-label={`지출 ${i + 1}`}>
                <legend className="tk-sr-only">지출 {i + 1}</legend>
                <div className="ev-grid">
                  <label className="tk-field">
                    <span>내용</span>
                    <input
                      className="tk-input"
                      value={expense.title}
                      maxLength={50}
                      onChange={(e) =>
                        editExpense(expense.id, { title: e.target.value })
                      }
                    />
                  </label>
                  <label className="tk-field">
                    <span>금액 (원)</span>
                    <input
                      className="tk-input"
                      inputMode="numeric"
                      value={expense.amount}
                      maxLength={14}
                      placeholder="예: 35,000"
                      onChange={(e) =>
                        editExpense(expense.id, { amount: e.target.value })
                      }
                    />
                  </label>
                  <label className="tk-field">
                    <span>결제한 사람</span>
                    <select
                      className="tk-select"
                      value={expense.payer}
                      onChange={(e) =>
                        editExpense(expense.id, { payer: e.target.value })
                      }
                    >
                      <option value="">결제자를 선택하세요</option>
                      {people.map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div
                  className="quick-options"
                  role="group"
                  aria-label={`지출 ${i + 1} 비용을 나눌 사람`}
                >
                  {people.map((p) => (
                    <label className="quick-check" key={p.id}>
                      <input
                        type="checkbox"
                        checked={expense.members.includes(p.id)}
                        onChange={(e) =>
                          editExpense(expense.id, {
                            members: e.target.checked
                              ? [...expense.members, p.id]
                              : expense.members.filter((id) => id !== p.id),
                          })
                        }
                      />
                      {p.name}
                    </label>
                  ))}
                </div>
                <div className="ev-actions">
                  <button
                    className="tk-btn ghost"
                    type="button"
                    onClick={() =>
                      editExpense(expense.id, {
                        members: people.map((p) => p.id),
                      })
                    }
                  >
                    모두 분담
                  </button>
                  <button
                    className="tk-btn ghost"
                    type="button"
                    disabled={expenses.length <= 1}
                    onClick={() => {
                      setExpenses(expenses.filter((e) => e.id !== expense.id));
                      setResult(null);
                    }}
                  >
                    이 지출 삭제
                  </button>
                </div>
              </fieldset>
            </details>
          ))}
        </div>
        <button
          className="tk-btn ghost"
          type="button"
          disabled={expenses.length >= 100}
          onClick={() => {
            const id = crypto.randomUUID();
            setExpenses([
              ...expenses,
              {
                id,
                title: "",
                amount: "",
                payer: people[0].id,
                members: people.map((p) => p.id),
              },
            ]);
            setExpandedExpense(id);
            setResult(null);
          }}
        >
          지출 추가
        </button>
      </section>
      <div className="ev-actions">
        <button className="tk-btn" type="button" onClick={run}>
          나눌 금액 계산
        </button>
        <button
          className="tk-btn ghost"
          type="button"
          onClick={() => {
            setPeople([
              { id: "p1", name: "하늘" },
              { id: "p2", name: "바다" },
              { id: "p3", name: "나무" },
            ]);
            setExpenses([
              {
                id: "e1",
                title: "함께 먹은 식사",
                amount: "35000",
                payer: "p1",
                members: ["p1", "p2", "p3"],
              },
              {
                id: "e2",
                title: "둘이 마신 커피",
                amount: "9000",
                payer: "p2",
                members: ["p1", "p2"],
              },
            ]);
            setResult(null);
          }}
        >
          예시 넣기
        </button>
      </div>
      {error && (
        <p role="alert" className="tk-warn">
          {error}
        </p>
      )}
      {result && (
        <section className="quick-result" aria-live="polite">
          <h2>총 지출 {money(result.total)}</h2>
          <div className="ev-overflow">
            <table className="tk-table">
              <thead>
                <tr>
                  <th>이름</th>
                  <th>부담할 돈</th>
                  <th>이미 결제한 돈</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{money(p.share)}</td>
                    <td>{money(p.paid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>송금 안내</h3>
          {!result.transfers.length ? (
            <p>추가로 주고받을 금액이 없습니다.</p>
          ) : (
            <ul>
              {result.transfers.map((t, i) => (
                <li key={i}>
                  {name(t.from)} → {name(t.to)}{" "}
                  <strong>{money(t.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
          <div className="ev-actions">
            <CopyButton text={report} label="결과 복사" />
            <ResultImage filename="split-bill" sheet={{
              title: "더치페이 정산표", subtitle: `총 지출 ${money(result.total)} · ${people.length}명`,
              sections: [
                { heading: "각자 부담할 금액", rows: result.rows.map(p => ({ text: `${p.name} · ${money(p.share)}`, detail: `이미 결제한 금액 ${money(p.paid)}` })) },
                { heading: "송금 안내", rows: result.transfers.length ? result.transfers.map(t => ({ text: `${name(t.from)} → ${name(t.to)}`, detail: money(t.amount) })) : [{ text: "추가로 주고받을 금액이 없습니다." }] },
              ],
            }} />
            <button
              className="tk-btn ghost"
              type="button"
              onClick={() =>
                downloadFile(
                  textCsv([
                    [
                      "이름",
                      "부담 금액",
                      "결제 금액",
                      "받을 금액(음수는 보낼 금액)",
                    ],
                    ...result.rows.map((p) => [
                      p.name,
                      p.share,
                      p.paid,
                      p.balance,
                    ]),
                  ]),
                  "split-bill.csv",
                  "text/csv;charset=utf-8",
                )
              }
            >
              CSV 저장
            </button>
          </div>
        </section>
      )}
      <p className="tk-note">
        금액은 원 단위 정수로 계산합니다. 나누어떨어지지 않는 1원은 참여자에게
        순서대로 배분해 합계를 맞춥니다. 실제 송금은 하지 않으며 입력한 이름과
        지출은 서버에 보내지 않습니다.
      </p>
    </div>
  );
}
