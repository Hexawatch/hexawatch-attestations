# hexawatch-attestations

The contract [Hexawatch](https://hexawatch.xyz) will use to record that a scan report existed at a point in time, with its tests.

**Status: not deployed to mainnet yet, and not audited.** The contract address will be added here and on the site after deployment.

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
