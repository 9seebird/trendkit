"use client";

import { useEffect, useState } from "react";
import { TextEditor } from "../_components/Workspace";
import { cleanText, compareText, type CleanupOptions, type DiffMode } from "@/lib/everyday/quick-tools";
import { sendToTool, takeToolHandoff } from "@/lib/tool-handoff";
import { trackTool } from "@/lib/tool-activity";
import { Choices, CopyButton, downloadFile, TextArea } from "./shared";

export function TextDiff() {
  const [before, setBefore] = useState(""), [after, setAfter] = useState("");
  const [mode, setMode] = useState<DiffMode>("line"), [trim, setTrim] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof compareText> | null>(null), [error, setError] = useState("");
  useEffect(() => { void takeToolHandoff("text-diff").then(item => { if (item?.kind === "text") setBefore(item.text); }).catch(() => {}); }, []);
  const change = (setter: (s: string) => void, value: string) => { setter(value); setResult(null); };
  const report = result?.parts.map(p => `${p.type === "add" ? "[추가]" : p.type === "remove" ? "[삭제]" : "[동일]"}\n${p.text}`).join("\n") ?? "";
  function run() {
    try { setResult(compareText(before, after, mode, trim)); setError(""); trackTool("complete", "text-diff"); }
    catch (e) { setError((e as Error).message); }
  }
  return <div className="tk-panel quick-panel">
    <div className="ev-grid"><TextArea label="수정 전 글" value={before} onChange={v => change(setBefore, v)} maxLength={50_000} placeholder="원문을 붙여넣으세요." />
      <TextArea label="수정 후 글" value={after} onChange={v => change(setAfter, v)} maxLength={50_000} placeholder="수정된 글을 붙여넣으세요." /></div>
    <Choices label="비교 단위" value={mode} options={[{ value: "line", label: "줄" }, { value: "word", label: "단어" }, { value: "character", label: "글자" }]} onChange={v => { setMode(v); setResult(null); }} />
    {mode === "line" && <label className="quick-check"><input type="checkbox" checked={trim} onChange={e => { setTrim(e.target.checked); setResult(null); }} />줄 끝 공백 무시</label>}
    <div className="ev-actions"><button className="tk-btn" type="button" onClick={run} disabled={!before && !after}>차이 비교</button>
      <button className="tk-btn ghost" type="button" onClick={() => { setBefore("회의는 금요일 오후 2시입니다.\n회의실 A에서 만나요."); setAfter("회의는 금요일 오후 3시입니다.\n회의실 B에서 만나요.\n자료를 가져와 주세요."); setResult(null); }}>예시 넣기</button>
      <button className="tk-btn ghost" type="button" onClick={() => { setBefore(after); setAfter(before); setResult(null); }}>두 글 바꾸기</button></div>
    {error && <p role="alert" className="tk-warn">{error}</p>}
    {result && <section className="quick-result" aria-label="비교 결과" aria-live="polite">
      <h2>{result.changed ? "추가·삭제된 부분" : "비교 기준에서 같은 글입니다"}</h2>
      <p className="tk-note">붉은색은 삭제, 초록색은 추가입니다.{result.coarse ? " 긴 변경 구간은 한 묶음으로 표시했습니다. 줄 단위로 바꾸면 더 자세히 볼 수 있어요." : ""}</p>
      <div className="quick-diff">{result.parts.map((p, i) => p.type === "remove" ? <del key={i}>{p.text}</del> : p.type === "add" ? <ins key={i}>{p.text}</ins> : <span key={i}>{p.text}</span>)}</div>
      <div className="ev-actions"><CopyButton text={report} label="비교 결과 복사" /><button className="tk-btn ghost" type="button" onClick={() => downloadFile(report, "text-diff.txt", "text/plain;charset=utf-8")}>TXT 저장</button></div>
    </section>}
    <p className="tk-note">입력한 글은 서버로 보내지 않습니다. 비교 결과를 내보내기 전에 원문과 함께 확인하세요.</p>
  </div>;
}

const optionLabels: [keyof CleanupOptions, string][] = [["trim", "줄 앞뒤 공백 제거"], ["spaces", "연속 공백·탭을 한 칸으로"], ["blankLines", "과도한 빈 줄 줄이기"], ["joinLines", "문단 안 줄바꿈 합치기"], ["duplicates", "똑같은 줄 중복 제거"]];
export function TextCleaner() {
  const [text, setText] = useState(""), [result, setResult] = useState<string | null>(null), [error, setError] = useState("");
  const [options, setOptions] = useState<CleanupOptions>({ trim: true, spaces: true, blankLines: true, joinLines: false, duplicates: false });
  useEffect(() => { void takeToolHandoff("text-cleaner").then(item => { if (item?.kind === "text") setText(item.text); }).catch(() => {}); }, []);
  function run() { try { setResult(cleanText(text, options)); setError(""); trackTool("complete", "text-cleaner"); } catch (e) { setError((e as Error).message); } }
  async function send(target: string) { try { await sendToTool({ target, kind: "text", text: result ?? "" }); } catch (e) { setError((e as Error).message); } }
  return <div className="tk-panel quick-panel">
    <TextArea label="정리할 원문" value={text} onChange={v => { setText(v); setResult(null); }} maxLength={100_000} placeholder="PDF나 웹에서 복사한 글을 붙여넣으세요." />
    <div className="quick-options" role="group" aria-label="글 정리 항목">{optionLabels.map(([key, label]) => <label className="quick-check" key={key}><input type="checkbox" checked={options[key]} onChange={e => { setOptions({ ...options, [key]: e.target.checked }); setResult(null); }} />{label}</label>)}</div>
    {options.joinLines && <p className="tk-note">문단 안 줄바꿈 합치기는 목록·시·코드의 줄 구분도 바꿉니다. 결과를 확인하세요.</p>}
    <div className="ev-actions"><button className="tk-btn" type="button" onClick={run} disabled={!text}>글 정리하기</button>
      <button className="tk-btn ghost" type="button" onClick={() => { setText("  복사한   글을 정리합니다.  \n\n\n\n같은 줄\n같은 줄\n  마지막 줄  "); setResult(null); }}>예시 넣기</button>
      <button className="tk-btn ghost" type="button" disabled={!text} onClick={() => { setText(""); setResult(null); }}>원문 지우기</button></div>
    {error && <p role="alert" className="tk-warn">{error}</p>}
    {result !== null && <section className="quick-result" aria-live="polite"><h2>정리 결과</h2><p className="tk-note">원문 {Array.from(text).length.toLocaleString()}자 · 결과 {Array.from(result).length.toLocaleString()}자</p>
      <TextEditor label="정리된 글" readOnly value={result} />
      <div className="ev-actions"><CopyButton text={result} label="정리된 글 복사" /><button className="tk-btn ghost" type="button" onClick={() => downloadFile(result, "cleaned-text.txt", "text/plain;charset=utf-8")}>TXT 저장</button>
        <button className="tk-btn ghost" type="button" onClick={() => void send("character-count")}>글자 수 세기로 보내기</button><button className="tk-btn ghost" type="button" onClick={() => void send("text-diff")}>차이 비교로 보내기</button></div>
    </section>}
    <p className="tk-note">원문은 정리 버튼을 눌러도 그대로 남습니다. 입력한 내용은 서버로 보내지 않습니다.</p>
  </div>;
}
