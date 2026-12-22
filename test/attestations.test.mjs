import assert from "node:assert/strict";
import { keccak256, encodePacked, toHex } from "viem";
import { accounts, artifact, deploy, send, read, reverts, it, done } from "./helpers.mjs";

const [ATTESTER, OTHER, NEXT] = accounts;
const A = artifact("../HexawatchAttestations.sol", "HexawatchAttestations");
const addr = await deploy(A, [ATTESTER]);
const W = (fn, args, from = ATTESTER) => send(addr, A.abi, fn, args, from);
const R = (fn, args) => read(addr, A.abi, fn, args);

const h = (s) => keccak256(toHex(s));
const target = keccak256(encodePacked(["string", "bytes32"], ["example.com", h("salt-1")]));

console.log("HexawatchAttestations");

await it("attestScan stores the scan, counts it and emits ScanAttested", async () => {
  const report = h("report-1");
  const r = await W("attestScan", [target, report, 3, 7]);
  const s = await R("getScan", [report]);
  assert.deepEqual([s.targetCommit, s.maxSeverity, s.findingCount], [target, 3, 7]);
  assert.ok(s.timestamp > 0n);
  const [t, sev, count, ts] = await R("scans", [report]);
  assert.deepEqual([t, sev, count, ts], [target, 3, 7, s.timestamp]);
  assert.equal(await R("scanCount"), 1n);
  const [e] = r.events;
  assert.equal(e.eventName, "ScanAttested");
  assert.deepEqual(e.args, { reportHash: report, targetCommit: target, maxSeverity: 3, findingCount: 7, timestamp: s.timestamp });
});

await it("unknown report reads back as a zero struct", async () => {
  assert.equal((await R("getScan", [h("never")])).timestamp, 0n);
  assert.equal((await R("getBench", [h("never")])).timestamp, 0n);
});

await it("attestScan rejects a duplicate report, severity > 4 and zero hashes", async () => {
  await reverts(W("attestScan", [target, h("report-1"), 1, 1]), "already attested");
  await reverts(W("attestScan", [target, h("report-2"), 5, 1]), "bad severity");
  await reverts(W("attestScan", [target, toHex(0, { size: 32 }), 1, 1]), "zero hash");
  await reverts(W("attestScan", [toHex(0, { size: 32 }), h("report-2"), 1, 1]), "zero hash");
  await W("attestScan", [target, h("report-2"), 4, 65535]);
  assert.equal(await R("scanCount"), 2n);
});

const bench = (run, f1 = 8123, p = 9000, rc = 7300, sev = 42) => [h("agent-hexawatch-v1"), h("bench-2026.12"), f1, p, rc, sev, run];

await it("attestBench stores the run, counts it and emits BenchAttested", async () => {
  const run = h("run-1");
  const r = await W("attestBench", bench(run));
  const b = await R("getBench", [run]);
  assert.deepEqual(
    [b.agentId, b.benchVersion, b.f1Bps, b.precisionBps, b.recallBps, b.severityScore],
    [h("agent-hexawatch-v1"), h("bench-2026.12"), 8123, 9000, 7300, 42],
  );
  assert.ok(b.timestamp > 0n);
  assert.equal(await R("benchCount"), 1n);
  const [e] = r.events;
  assert.equal(e.eventName, "BenchAttested");
  assert.equal(e.args.runHash, run);
  assert.equal(e.args.f1Bps, 8123);
  assert.equal(e.args.timestamp, b.timestamp);
});

await it("attestBench rejects bps > 10000, a duplicate run and zero hashes", async () => {
  await reverts(W("attestBench", bench(h("run-2"), 10001)), "bad bps");
  await reverts(W("attestBench", bench(h("run-2"), 1, 10001)), "bad bps");
  await reverts(W("attestBench", bench(h("run-2"), 1, 1, 10001)), "bad bps");
  await reverts(W("attestBench", bench(h("run-1"))), "already attested");
  await reverts(W("attestBench", bench(toHex(0, { size: 32 }))), "zero hash");
  await W("attestBench", bench(h("run-2"), 10000, 10000, 10000));
  assert.equal(await R("benchCount"), 2n);
});

await it("only the attester attests", async () => {
  await reverts(W("attestScan", [target, h("report-x"), 1, 1], OTHER), "not attester");
  await reverts(W("attestBench", bench(h("run-x")), OTHER), "not attester");
});

await it("attester rotation: only the attester rotates, the old one loses access", async () => {
  await reverts(W("setAttester", [OTHER], OTHER), "not attester");
  await reverts(W("setAttester", [toHex(0, { size: 20 })]), "zero address");
  const r = await W("setAttester", [NEXT]);
  assert.deepEqual(r.events[0].args, { previous: ATTESTER, next: NEXT });
  assert.equal(await R("attester"), NEXT);
  await reverts(W("attestScan", [target, h("report-3"), 1, 1]), "not attester");
  await W("attestScan", [target, h("report-3"), 1, 1], NEXT);
  await W("setAttester", [ATTESTER], NEXT);
});

done("attestations");
