"use client";
import { useEffect, useRef, useState } from "react";
import { readImage, type OcrResult } from "@/lib/everyday/ocr";
import { FileDrop } from "./shared";
export default function PhotoReader({
  onRead,
  label = "사진에서 글자 가져오기",
  sample,
}: {
  onRead: (result: OcrResult, file: File) => void;
  label?: string;
  sample?: string;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const active = useRef(true);
  const locked = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  async function open(files: File[]) {
    if (!files[0] || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setPreview(URL.createObjectURL(files[0]));
    try {
      const result = await readImage(files[0], (s) => {
        if (active.current) setStatus(s);
      });
      if (active.current) {
        onRead(result, files[0]);
        setStatus(
          result.text
            ? "글자를 읽었어요. 아래 내용을 확인하고 고치세요."
            : "글자를 찾지 못했어요. 선명한 사진을 다시 선택하세요.",
        );
      }
    } catch (e) {
      if (active.current) {
        setError(e instanceof Error ? e.message : "사진을 읽지 못했어요.");
        setStatus("");
      }
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  }
  return (
    <div className="ev-box ev-stack">
      <FileDrop
        label={busy ? "사진 인식 중…" : label}
        accept="image/png,image/jpeg,image/webp,image/bmp"
        onFiles={open}
      />
      {sample && (
        <button
          className="tk-btn ghost"
          disabled={busy}
          onClick={async () => {
            try {
              const response = await fetch(sample);
              if (!response.ok) throw Error();
              await open([
                new File([await response.blob()], "예시.png", {
                  type: "image/png",
                }),
              ]);
            } catch {
              setError("예시 사진을 불러오지 못했어요.");
            }
          }}
        >
          예시 사진 읽어보기
        </button>
      )}
      {preview && <img src={preview} alt="선택한 사진" className="ev-photo" />}
      <p role="status">{status}</p>
      {error && (
        <p role="alert" className="tk-warn">
          {error}
        </p>
      )}
      <p className="tk-note">
        사진은 이 브라우저에서 읽습니다. 처음에는 한국어·영어 인식 자료를
        내려받아 시간이 걸릴 수 있어요. 표와 글자의 인식 결과를 확인해 주세요.
      </p>
    </div>
  );
}
