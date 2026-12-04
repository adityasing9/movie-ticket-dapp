# 🎬 Marquee — Movie Ticket Booking DApp

A full-stack decentralized **Movie Ticket Booking DApp** built with **Solidity**, **Hardhat 3**, **React + TypeScript**, **Tailwind CSS**, and **ethers.js v6**. Organizers can launch screenings on-chain, patrons can reserve seats with deterministic ETH escrow and instant self-service cancellation refunds, and the smart contract prevents double-booking of any seat.

🔗 **Live App:** [https://movie-ticket-dapp.vercel.app](https://movie-ticket-dapp.vercel.app)  
📜 **Sepolia Contract:** [`0x6BC2A90ae28F4E217477f00Ff1a7dfA23e0f6233`](https://sepolia.etherscan.io/address/0x6BC2A90ae28F4E217477f00Ff1a7dfA23e0f6233) (Chain ID `11155111`)

---

## ✨ Key Features

- **Create Movie Shows (`createShow`)**: Organizers define the movie title, fixed ticket price (in ETH), and total seat capacity (`1–100`).
- **Interactive Seat Map & Double-Booking Prevention (`bookSeat`, `getSeatStatus`)**: Live auditorium seat grid showing available, your booked seats, and seats taken by others. Attempting to book an already-reserved seat reverts on-chain (`"Seat already booked"`).
- **Instant Cancellation & Refund (`cancelTicket`)**: Ticket owners can cancel a reservation at any time before withdrawal and receive an immediate full ETH refund from contract escrow.
- **Organizer Box Office (`withdrawFunds`, `removeShow`)**: Organizers can track ticket sales, withdraw collected escrow revenue, and remove settled shows (`0 ETH` escrow).
- **Dual Provider Modes**:
  - **Local Sandbox Mode**: Instant deterministic in-browser EVM simulation with pre-funded test accounts—no wallet required to explore.
  - **MetaMask Mode**: Live on-chain transactions on **Sepolia Testnet (`11155111`)**.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Smart Contract** | Solidity `^0.8.20`, Hardhat 3, Hardhat Ignition, Viem |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion |
| **Web3 Integration** | `ethers` v6 (`BrowserProvider`, `Contract`) |
| **Deployment** | Ethereum Sepolia Testnet & Vercel |

---

## 📁 Project Structure

```text
movie-ticket-dapp/
├── contracts/
│   └── MovieTicketBooking.sol      # Core ticketing, escrow & double-booking guard contract
├── ignition/
│   ├── modules/
│   │   └── MovieTicketBooking.ts   # Hardhat Ignition deployment module
│   └── deployments/
│       └── chain-11155111/         # Sepolia deployment artifacts & address
├── test/
│   └── MovieTicketBooking.ts       # Hardhat + Viem unit test suite (7 passing tests)
├── frontend/
│   ├── src/
│   │   ├── abi.json                # Synced contract ABI
│   │   ├── blockchain/             # MetaMask Web3 client & deterministic sandbox engine
│   │   ├── components/             # Shows, Seat Map, My Tickets, Organizer, Wallet views
│   │   └── App.tsx                 # Main application shell
│   └── package.json
└── hardhat.config.ts
```

---

## 🚀 Getting Started Locally

### 1. Install Dependencies
```bash
npm install
npm --prefix frontend install
```

### 2. Compile & Run Smart Contract Tests
```bash
npx hardhat compile
npx hardhat test
```

### 3. Run Local Blockchain & Deploy (Optional Local Testing)
```bash
# Terminal 1: Start local Hardhat node
npx hardhat node

# Terminal 2: Deploy contract locally
npx hardhat ignition deploy ignition/modules/MovieTicketBooking.ts --network localhost
```

### 4. Start the Frontend Dev Server
```bash
npm --prefix frontend run dev
```

---

## 🌐 Deploying to Sepolia

1. Configure your Sepolia RPC URL and test account private key in Hardhat's encrypted keystore:
   ```bash
   npx hardhat keystore set SEPOLIA_RPC_URL
   npx hardhat keystore set SEPOLIA_PRIVATE_KEY
   ```
2. Deploy via Hardhat Ignition:
   ```bash
   npx hardhat ignition deploy ignition/modules/MovieTicketBooking.ts --network sepolia
   ```
