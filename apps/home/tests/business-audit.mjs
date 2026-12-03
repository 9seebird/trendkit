import test from "node:test";
import assert from "node:assert/strict";
import { compareField, safeSourceUrl } from "../lib/business-audit.ts";

test("비어 있는 게시 정보나 기준 정보는 불일치로 단정하지 않는다", () => {
  assert.equal(compareField("phone", "02-1234-5678", ""), "not-entered");
  assert.equal(compareField("phone", "", "02-1234-5678"), "no-baseline");
});

test("전화번호 표기만 다른 값은 같고 실제 다른 번호는 확인이 필요하다", () => {
  assert.equal(compareField("phone", "02-1234-5678", "02 1234 5678"), "same");
  assert.equal(compareField("phone", "02-1234-5678", "02-1234-5679"), "different");
});

test("도로명과 지번 주소를 임의로 같은 위치라고 판단하지 않는다", () => {
  assert.equal(compareField("address", "서울 중구 을지로15길 6-5", "서울 중구 을지로3가 229-1"), "different");
});

test("외부 링크는 웹 주소만 열 수 있다", () => {
  assert.equal(safeSourceUrl("javascript:alert(1)"), null);
  assert.equal(safeSourceUrl("https://user:pass@example.com"), null);
  assert.equal(safeSourceUrl("https://example.com/store"), "https://example.com/store");
});
