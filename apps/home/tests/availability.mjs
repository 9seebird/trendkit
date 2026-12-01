import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const origin = process.env.TRENDKIT_TEST_ORIGIN || "http://localhost:3196";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
  throw new Error("Only a local QA server may be tested.");
const secret = () => randomBytes(32).toString("hex");
async function call(body, cookie = "") {
  const r = await fetch(origin + "/api/availability", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  return {
    status: r.status,
    data: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
const host = secret();
const input = {
  operation: "create",
  token: host,
  title: "QA 일정",
  options: ["2026-12-02T10:00", "2026-12-02T11:00", "2026-12-03T10:00"],
};
const created = await call(input);
assert.equal(created.status, 200, JSON.stringify(created.data));
assert.ok(created.data.manager);
assert.ok(created.cookie);
const code = created.data.code;
assert.equal((await call(input)).data.code, code);
const a = secret(),
  b = secret();
await Promise.all([
  call({
    operation: "vote",
    code,
    token: a,
    name: "가",
    slots: [input.options[0], input.options[1]],
  }),
  call({
    operation: "vote",
    code,
    token: b,
    name: "나",
    slots: [input.options[1]],
  }),
]);
const read = await call({ operation: "read", code, token: a });
assert.equal(read.status, 200, JSON.stringify(read.data));
assert.equal(read.data.votes.length, 2);
assert.equal(read.data.votes.filter((v) => v.mine).length, 1);
assert.ok(!JSON.stringify(read.data).includes(host));
assert.ok(!JSON.stringify(read.data).includes(a));
assert.ok(!read.data.manager);
assert.equal(
  (
    await call({
      operation: "vote",
      code,
      token: a,
      name: "가",
      slots: ["2026-12-05T09:00"],
    })
  ).status,
  400,
);
assert.equal(
  (await call({ operation: "finalize", code, chosen: input.options[1] }))
    .status,
  403,
);
const finalized = await call(
  { operation: "finalize", code, chosen: input.options[1] },
  created.cookie,
);
assert.equal(finalized.status, 200, JSON.stringify(finalized.data));
assert.equal(finalized.data.chosen, input.options[1]);
assert.equal(
  (await call({ operation: "withdraw", code, token: a })).status,
  409,
);
assert.equal(
  (await call({ operation: "reopen", code }, created.cookie)).status,
  200,
);
await call({ operation: "withdraw", code, token: a });
const last = await call({ operation: "read", code, token: b });
assert.equal(last.data.votes.length, 1);
assert.equal(last.data.votes[0].name, "나");
assert.equal(
  (
    await call({
      operation: "create",
      token: secret(),
      title: "bad",
      options: ["2026-02-30T10:00"],
    })
  ).status,
  400,
);
console.log(
  "PASS: room retry, simultaneous votes, private credentials, invalid slots, manager access, finalize/close/reopen/withdraw",
);
