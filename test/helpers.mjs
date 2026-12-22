// Shared test harness: an in-process Hardhat network (chain 31337) driven through viem. No node to start.
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, custom, getAddress, parseEventLogs } from "viem";
import { compile } from "../compile.mjs";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
process.env.HARDHAT_CONFIG ??= path.join(HERE, "..", "hardhat.config.cjs");
const { network } = (await import("hardhat")).default;

export const chain = {
  id: 31337,
  name: "hardhat",
  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
};
const transport = custom(network.provider);
export const pub = createPublicClient({ chain, transport, pollingInterval: 50 });
export const accounts = (await pub.request({ method: "eth_accounts" })).map((a) => getAddress(a));
export const as = (account) => createWalletClient({ chain, transport, account });

export const artifact = (file, name) => compile(path.join(HERE, file), name);

export async function deploy(a, args = [], from = accounts[0]) {
  const hash = await as(from).deployContract({ abi: a.abi, bytecode: a.bytecode, args });
  return (await pub.waitForTransactionReceipt({ hash })).contractAddress;
}
export async function send(address, abi, functionName, args, from = accounts[0], value = 0n) {
  const hash = await as(from).writeContract({ address, abi, functionName, args, value, chain });
  const r = await pub.waitForTransactionReceipt({ hash });
  return { ...r, events: parseEventLogs({ abi, logs: r.logs }) };
}
export const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });

export async function reverts(p, msg) {
  await assert.rejects(p, (e) => [e.shortMessage, e.message, e.details].some((s) => (s || "").includes(msg)));
}

let passed = 0;
let failed = 0;
export async function it(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${e.shortMessage || e.message}`);
  }
}
export function done(suite) {
  console.log(`${suite}: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
