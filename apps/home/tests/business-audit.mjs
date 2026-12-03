import test from "node:test";
import assert from "node:assert/strict";
import { applyPlaceCandidate, compareField, EMPTY_VALUES, safeSourceUrl } from "../lib/business-audit.ts";
import { parsePlaceCandidates } from "../lib/business-listing-providers.ts";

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

test("다른 검색 후보를 고르면 이전 후보의 수동·API 정보가 섞이지 않는다", () => {
  const firstCandidate = {
    name: "첫 숙소", address: "서울 중구 1", phone: "02-1111-1111", detailUrl: "https://example.com/1", category: "숙박",
  };
  const first = applyPlaceCandidate({ ...EMPTY_VALUES, parking: "무료 주차" }, [], {
    ...firstCandidate,
  });
  const second = applyPlaceCandidate({ ...first.values, parking: "무료 주차" }, first.imported, {
    name: "다른 숙소", address: "서울 중구 2", phone: "", detailUrl: "", category: "숙박",
  }, firstCandidate);
  assert.equal(second.values.name, "다른 숙소");
  assert.equal(second.values.address, "서울 중구 2");
  assert.equal(second.values.phone, "");
  assert.equal(second.values.parking, "");
  assert.deepEqual(second.imported, ["name", "address"]);
});

test("같은 검색 후보를 다시 선택하면 직접 확인한 다른 항목을 유지한다", () => {
  const candidate = { name: "첫 숙소", address: "서울 중구 1", phone: "", detailUrl: "", category: "숙박" };
  const result = applyPlaceCandidate({ ...EMPTY_VALUES, parking: "무료 주차" }, ["name", "address"], candidate, candidate);
  assert.equal(result.values.parking, "무료 주차");
});

test("카카오 공식 검색 응답에서 장소명·주소·전화번호를 판독한다", () => {
  const kakao = parsePlaceCandidates({ documents: [{ place_name: "푸른 펜션", road_address_name: "강원 강릉시 해안로 1", phone: "033-111-2222", place_url: "http://place.map.kakao.com/123", category_name: "숙박" }] });
  assert.equal(kakao[0].name, "푸른 펜션");
  assert.equal(kakao[0].address, "강원 강릉시 해안로 1");
  assert.equal(kakao[0].phone, "033-111-2222");
  assert.equal(kakao[0].detailUrl, "http://place.map.kakao.com/123");
  assert.equal(parsePlaceCandidates({ documents: [{ place_name: "푸른 펜션", address_name: "강원 강릉시 1", place_url: "https://example.com/other" }] })[0].detailUrl, "");
});
