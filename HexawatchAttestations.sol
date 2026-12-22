// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Hexawatch attestations
/// @notice Public proof that a Hexawatch scan or benchmark run happened. Only hashes and small numbers go on chain:
///         a scan is keyed by the hash of its report and names its target by a salted commit
///         (keccak256(domain, salt), computed off chain). Vulnerability details never touch the chain.
contract HexawatchAttestations {
    struct Scan {
        bytes32 targetCommit;
        uint8 maxSeverity; // 0 info, 1 low, 2 medium, 3 high, 4 critical
        uint16 findingCount;
        uint64 timestamp;
    }

    struct Bench {
        bytes32 agentId;
        bytes32 benchVersion;
        uint32 f1Bps;
        uint32 precisionBps;
        uint32 recallBps;
        uint32 severityScore;
        uint64 timestamp;
    }

    uint8 public constant MAX_SEVERITY = 4;
    uint32 public constant BPS = 10_000;

    address public attester;
    mapping(bytes32 => Scan) public scans;
    mapping(bytes32 => Bench) public benches;
    uint256 public scanCount;
    uint256 public benchCount;

    event AttesterChanged(address indexed previous, address indexed next);
    event ScanAttested(
        bytes32 indexed reportHash, bytes32 indexed targetCommit, uint8 maxSeverity, uint16 findingCount, uint64 timestamp
    );
    event BenchAttested(
        bytes32 indexed runHash,
        bytes32 indexed agentId,
        bytes32 benchVersion,
        uint32 f1Bps,
        uint32 precisionBps,
        uint32 recallBps,
        uint32 severityScore,
        uint64 timestamp
    );

    modifier onlyAttester() {
        require(msg.sender == attester, "not attester");
        _;
    }

    constructor(address attester_) {
        require(attester_ != address(0), "zero address");
        attester = attester_;
        emit AttesterChanged(address(0), attester_);
    }

    function setAttester(address next) external onlyAttester {
        require(next != address(0), "zero address");
        emit AttesterChanged(attester, next);
        attester = next;
    }

    function attestScan(bytes32 targetCommit, bytes32 reportHash, uint8 maxSeverity, uint16 findingCount)
        external
        onlyAttester
    {
        require(targetCommit != bytes32(0) && reportHash != bytes32(0), "zero hash");
        require(maxSeverity <= MAX_SEVERITY, "bad severity");
        // timestamp is never 0 on a live chain, so it doubles as the "exists" flag
        require(scans[reportHash].timestamp == 0, "already attested");
        uint64 ts = uint64(block.timestamp);
        scans[reportHash] = Scan(targetCommit, maxSeverity, findingCount, ts);
        scanCount += 1;
        emit ScanAttested(reportHash, targetCommit, maxSeverity, findingCount, ts);
    }

    function attestBench(
        bytes32 agentId,
        bytes32 benchVersion,
        uint32 f1Bps,
        uint32 precisionBps,
        uint32 recallBps,
        uint32 severityScore,
        bytes32 runHash
    ) external onlyAttester {
        require(agentId != bytes32(0) && runHash != bytes32(0), "zero hash");
        require(f1Bps <= BPS && precisionBps <= BPS && recallBps <= BPS, "bad bps");
        require(benches[runHash].timestamp == 0, "already attested");
        uint64 ts = uint64(block.timestamp);
        benches[runHash] = Bench(agentId, benchVersion, f1Bps, precisionBps, recallBps, severityScore, ts);
        benchCount += 1;
        emit BenchAttested(runHash, agentId, benchVersion, f1Bps, precisionBps, recallBps, severityScore, ts);
    }

    /// @notice Zero struct (timestamp 0) when `reportHash` was never attested.
    function getScan(bytes32 reportHash) external view returns (Scan memory) {
        return scans[reportHash];
    }

    /// @notice Zero struct (timestamp 0) when `runHash` was never attested.
    function getBench(bytes32 runHash) external view returns (Bench memory) {
        return benches[runHash];
    }
}
