# hexawatch-attestations

The contract [Hexawatch](https://hexawatch.xyz) uses to record that a scan report existed at a point in time, with its tests.

**Status: live on Robinhood Chain mainnet since 2026-12-23. Not audited.**

| | |
|---|---|
| Chain | Robinhood Chain, chain ID 4663 |
| Contract | [`0x626F9B7e95065432818e3076d5f734AB9D210480`](https://robinhoodchain.blockscout.com/address/0x626F9B7e95065432818e3076d5f734AB9D210480) |
| Deployment | [`0xd36f806e…7bc16218`](https://robinhoodchain.blockscout.com/tx/0xd36f806e481161ac8068e8a3ba0aef7a5762013960c23ab15a6154207bc16218) |
| Attester at deployment | `0xA6328D1093315fE93A59D199Bd323B612230A0e1` |
| First report recorded | [`0xb6b50172…c4dddd1d`](https://robinhoodchain.blockscout.com/tx/0xb6b50172e363ed48b9c521276876a03ed5e5c28314baacf6a5a7155dc4dddd1d), a scan of hexawatch.xyz |

## What goes on chain

| Stored | Not stored |
|---|---|
| Hash of the report | The findings |
| `keccak256(domain, salt)` | The domain name |
| Highest severity and number of findings | Who asked for the scan |
| Block timestamp | |

The severity and the count are public, so they are readable by anyone who sees the transaction.

## What you can check in the code

- **It cannot hold funds through normal use.** No function is `payable` and nothing transfers ETH or tokens.
- **Records cannot be edited or deleted.** Each report hash can be written once, and there is no update or delete function.
- **No upgrade path.** There is no proxy, `delegatecall` or `selfdestruct`.
- **One role.** Only `attester` can write. It can hand the role to another address, nothing else.

## What still rests on trust

The contract proves that a hash was recorded, and when. It does not prove that the scan was correct: the attester, which Hexawatch runs, decides what to record.

## Run the tests

```sh
npm ci
npm test
```

The tests run on an in-process Hardhat chain. Compiler: solc 0.8.24, optimizer 200 runs, viaIR, evm cancun. `npm run compile` writes the ABI, the bytecode and the standard input for explorer verification to `build/`.
