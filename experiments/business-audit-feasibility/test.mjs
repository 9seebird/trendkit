import test from "node:test";
import assert from "node:assert/strict";
import { compareFields, parseVisitKorea, sameRoadAddress, selectCandidates } from "./source-analysis.mjs";

test("도로명과 건물번호가 같고 주소 접두어만 다르면 같은 위치 후보로 둔다", () => {
  assert.equal(sameRoadAddress("서울 중구 을지로 30", "서울특별시 중구 을지로 30 롯데호텔"), true);
  assert.equal(sameRoadAddress("서울 관악구 난곡로 343", "서울 관악구 남부순환로161가길 71"), false);
});

test("이름이 바뀐 롯데호텔 후보도 주소 근거가 같으면 남긴다", () => {
  const rows = selectCandidates([
    { name: "더그랜드롯데 서울", address: "서울 중구 을지로 30", url: "https://place.map.kakao.com/1" },
    { name: "롯데호텔 월드", address: "서울 송파구 올림픽로 240", url: "javascript:alert(1)" },
  ], "롯데호텔 서울", "서울특별시 중구 을지로 30");
  assert.equal(rows[0].name, "더그랜드롯데 서울");
  assert.equal(rows[0].addressMatch, true);
  assert.equal(rows[0].url, "https://place.map.kakao.com/1");
});

test("온더록스 동명 두 주소는 합치지 않는다", () => {
  const rows = selectCandidates([
    { name: "온더록스", address: "서울 관악구 난곡로 343", url: "https://place.map.kakao.com/1" },
    { name: "온더록스", address: "서울 관악구 남부순환로161가길 71", url: "https://place.map.kakao.com/2" },
  ], "온더록스", "");
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0].address, rows[1].address);
  assert.equal(rows.every((row) => row.addressMatch === false), true);
});

test("관광공사 HTML 필드와 공식 호텔 값의 체크아웃 차이를 표시한다", () => {
  const html = `Lotte Hotel Seoul
    <strong>Check-in<!-- page.contentsView.etrm.hr --></strong><p>15:00</p>
    <strong>Check-out<!-- page.contentsView.lvgrm.hr --></strong><p>12:00</p>
    <p>서울특별시 중구 을지로 30 롯데호텔</p><p>+82-2-771-1000</p>`;
  const tourism = parseVisitKorea(html);
  assert.equal(tourism.checkin, "15:00");
  assert.equal(tourism.checkout, "12:00");
  const rows = compareFields({ address: "서울 중구 을지로 30", phone: "02-771-1000", checkin: "15:00", checkout: "11:00" }, tourism);
  assert.equal(rows.find((row) => row.key === "address")?.status, "same");
  assert.equal(rows.find((row) => row.key === "phone")?.status, "same");
  assert.equal(rows.find((row) => row.key === "checkin")?.status, "same");
  assert.equal(rows.find((row) => row.key === "checkout")?.status, "different");
});
