# Movie Ticket Booking DApp — Blockchain Technology (BAI505A) Case Study

## Quick Links

- **Live DApp (Vercel):** https://movie-ticket-dapp.vercel.app
- **Verified Sepolia Contract:** [`0x6BC2A90ae28F4E217477f00Ff1a7dfA23e0f6233`](https://sepolia.etherscan.io/address/0x6BC2A90ae28F4E217477f00Ff1a7dfA23e0f6233#code)
- **Network:** Ethereum Sepolia Testnet (Chain ID: `11155111`)

---

## Problem Statement

A decentralized movie ticketing system where an organizer creates a movie show, defines available seats (`1–100`) and ticket price (in ETH), and patrons reserve tickets on-chain. The smart contract enforces atomic seat ownership to prevent double-booking of the same seat, holds ticket payments in contract escrow, supports self-service ticket cancellations with instant ETH refunds, and allows organizers to withdraw collected revenue.

---

## Key Features & Security Mechanisms

- **Double-Booking Lock:** `bookSeat()` atomically verifies `s.seatOwner[_seatNumber] == address(0)` before assigning seat ownership to `msg.sender`, making double-booking impossible on-chain.
- **Reentrancy Protection (CEI Pattern):** Both `cancelTicket()` and `withdrawFunds()` follow strict **Checks-Effects-Interactions**—updating `seatOwner` and `fundsCollected` *before* executing `.call{value: ...}("")` with return-value verification.
- **Role-Based Access Control (RBAC):** Only the ticket holder (`s.seatOwner[_seatNumber] == msg.sender`) can cancel a seat and claim its refund; only the show's `organizer` can call `withdrawFunds()` or `removeShow()`.
- **Escrow Integrity & Payment Validation:** `bookSeat()` requires exact payment (`msg.value == s.ticketPrice`), and `removeShow()` reverts unless `s.fundsCollected == 0` so active patron escrow cannot be stranded.
- **Indexed Event Logging:** Emits `ShowCreated`, `TicketBooked`, `TicketCancelled`, `FundsWithdrawn`, and `ShowRemoved` for transparent indexing and Etherscan verification.
- **Dual Mode UI + Etherscan Verification:** Supports both **Local Demo** mode (deterministic in-browser EVM) and **Live Ethereum Sepolia** mode via MetaMask, with direct `sepolia.etherscan.io/tx/<hash>` links on every transaction.

---

## System Architecture

```mermaid
flowchart LR
    User["Patron / Organizer Browser"] --> UI["React + TypeScript UI (Vercel)"]
    UI -->|"MetaMask Mode (ethers.js v6)"| MM["MetaMask Wallet (Sepolia 11155111)"]
    UI -->|"Local Demo Mode"| EVM["Deterministic In-Browser EVM"]
    MM -->|"Signed Transactions"| Contract["MovieTicketBooking.sol (Sepolia)"]
    Contract -->|"Escrow ETH & Seat State"| Chain["Ethereum Sepolia Testnet"]
```

---

## Smart Contract Function Reference (`contracts/MovieTicketBooking.sol`)

| Function | Mutability | Access | Description |
| :--- | :--- | :--- | :--- |
| `createShow(_movieName, _ticketPrice, _totalSeats)` | `external` | Any organizer | Creates a show (`1–100` seats), sets `msg.sender` as organizer, emits `ShowCreated`. |
| `bookSeat(_showId, _seatNumber)` | `external payable` | Any patron | Prevents double-booking, verifies exact `ticketPrice`, updates escrow, emits `TicketBooked`. |
| `cancelTicket(_showId, _seatNumber)` | `external` | Seat owner only | Frees seat (`address(0)`), deducts escrow, refunds `ticketPrice` via `.call`, emits `TicketCancelled`. |
| `withdrawFunds(_showId)` | `external` | Organizer only | Transfers accumulated `fundsCollected` to organizer via `.call`, emits `FundsWithdrawn`. |
| `removeShow(_showId)` | `external` | Organizer only | Marks `exists = false` when `fundsCollected == 0`, emits `ShowRemoved`. |
| `getShowDetails(_showId)` | `external view` | Public | Returns `(movieName, organizer, ticketPrice, totalSeats)`. |
| `getSeatStatus(_showId, _seatNumber)` | `external view` | Public | Returns `(isBooked, owner)` for a given show and seat index. |
| `showExists(_showId)` | `external view` | Public | Returns `true` if the show ID is active. |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Smart Contract** | Solidity `^0.8.20` (compiled with `solc 0.8.39`), Hardhat 3, Hardhat Ignition, Viem |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion |
| **Web3 Client** | `ethers` v6 (`BrowserProvider`, `Contract`) |
| **Testing** | Hardhat `node:test` + Viem assertions, Node test runner (`contractEngine.test.ts`) |
| **Deployment** | Ethereum Sepolia Testnet & Vercel |

---

## How to Test

### 1. Test Live in Browser (No Setup Required)
1. Open **https://movie-ticket-dapp.vercel.app**.
2. **Without MetaMask (Local Sandbox):** Use the built-in **Local Demo** mode with 4 pre-funded accounts (switchable under the **Wallet** tab) to test `createShow`, `bookSeat`, double-booking protection, `cancelTicket` refunds, and `withdrawFunds`.
3. **With MetaMask (Sepolia Live):** Switch MetaMask to **Ethereum Sepolia**, click **Connect MetaMask** in the **Wallet** tab, and execute live transactions against the verified Sepolia contract. Every confirmed transaction surfaces a direct Sepolia Etherscan link.

### 2. Inspect Directly on Sepolia Etherscan
Open the [verified contract on Sepolia Etherscan](https://sepolia.etherscan.io/address/0x6BC2A90ae28F4E217477f00Ff1a7dfA23e0f6233#code) to inspect the verified Solidity source code, decoded transactions, indexed event logs (`ShowCreated`, `TicketBooked`, `TicketCancelled`, `FundsWithdrawn`), and Read/Write Contract methods.

### 3. Run Automated Tests Locally (16/16 Passing)
```bash
# Install root dependencies and run Hardhat 3 + Viem contract tests (8 tests)
npm install
npx hardhat test

# Run frontend engine & ABI-parity tests (8 tests)
node --experimental-strip-types frontend/src/blockchain/contractEngine.test.ts
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
npm --prefix frontend install
```

### 2. Compile & Run All Tests
```bash
npx hardhat compile
npx hardhat test
node --experimental-strip-types frontend/src/blockchain/contractEngine.test.ts
```

### 3. Deploy via Hardhat Ignition
**Local Hardhat Network:**
```bash
# Terminal 1
npx hardhat node

# Terminal 2
npx hardhat ignition deploy ignition/modules/MovieTicketBooking.ts --network localhost
```

**Ethereum Sepolia Testnet:**
```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy ignition/modules/MovieTicketBooking.ts --network sepolia
```

### 4. Run the Frontend Locally
```bash
npm --prefix frontend run dev
```
