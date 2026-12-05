import { BrowserProvider, Contract, type Eip1193Provider } from 'ethers';
import contractAbi from '../abi.json';
import {
  DEPLOYED_CONTRACT_ADDRESS,
  SEPOLIA_CHAIN_ID,
  SEPOLIA_CHAIN_ID_HEX,
  SEPOLIA_RPC_URL,
  ZERO_ADDRESS,
} from './constants';
import { addressesEqual, type OnChainShow } from './contractEngine';

declare global {
  interface Window {
    ethereum?: Eip1193Provider & {
      isMetaMask?: boolean;
      on?: (event: string, listener: (...args: unknown[]) => void) => void;
      removeListener?: (
        event: string,
        listener: (...args: unknown[]) => void
      ) => void;
    };
  }
}

export function hasInjectedWallet(): boolean {
  return typeof window !== 'undefined' && typeof window.ethereum !== 'undefined';
}

export async function connectMetaMaskWallet(): Promise<{
  address: string;
  chainId: number;
  balanceWei: bigint;
}> {
  if (!hasInjectedWallet() || !window.ethereum) {
    throw new Error(
      'MetaMask was not detected in this browser. Install MetaMask or use the built-in Local Hardhat #31337 Sandbox.'
    );
  }
  const provider = new BrowserProvider(window.ethereum);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  const balanceWei = await provider.getBalance(address);
  return {
    address,
    chainId: Number(network.chainId),
    balanceWei,
  };
}

export async function switchMetaMaskToLocalhost(): Promise<void> {
  if (!hasInjectedWallet() || !window.ethereum) {
    throw new Error('MetaMask is not installed.');
  }
  try {
    await window.ethereum.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
    });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 4902) {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: SEPOLIA_CHAIN_ID_HEX,
            chainName: 'Sepolia Testnet',
            nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
            rpcUrls: [SEPOLIA_RPC_URL],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

async function getWriteContract(contractAddress = DEPLOYED_CONTRACT_ADDRESS) {
  if (!window.ethereum) {
    throw new Error('MetaMask is not connected.');
  }
  const provider = new BrowserProvider(window.ethereum);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
    throw new Error(
      `Wrong network detected (chainId ${network.chainId}). Switch to Sepolia Testnet (11155111).`
    );
  }
  const signer = await provider.getSigner();
  return new Contract(contractAddress, contractAbi, signer);
}

export async function readShowsFromMetaMask(
  contractAddress = DEPLOYED_CONTRACT_ADDRESS
): Promise<{ shows: Record<number, OnChainShow>; showCount: number; balanceWei: bigint; blockNumber: number }> {
  if (!window.ethereum) {
    throw new Error('MetaMask is not connected.');
  }
  const provider = new BrowserProvider(window.ethereum);
  const code = await provider.getCode(contractAddress);
  if (!code || code === '0x') {
    throw new Error(
      `No contract bytecode found at ${contractAddress} on Sepolia (11155111).`
    );
  }
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const contract = new Contract(contractAddress, contractAbi, provider);
  const countBig: bigint = await contract.nextShowId();
  const showCount = Number(countBig);
  const shows: Record<number, OnChainShow> = {};

  for (let id = 0; id < showCount; id++) {
    const exists: boolean = await contract.showExists(id);
    if (!exists) continue;

    const details = await contract.getShowDetails(id);
    const movieName = String(details.movieName ?? details[0]);
    const organizer = String(details.organizer ?? details[1]);
    const ticketPrice = BigInt(details.ticketPrice ?? details[2]);
    const totalSeats = Number(details.totalSeats ?? details[3]);

    const seatResults = await Promise.all(
      Array.from({ length: totalSeats }, (_, seatIdx) =>
        contract.getSeatStatus(id, seatIdx)
      )
    );

    const seats: Record<number, string> = {};
    let seatsBooked = 0;
    for (let s = 0; s < seatResults.length; s++) {
      const isBooked = Boolean(seatResults[s].isBooked ?? seatResults[s][0]);
      const owner = String(seatResults[s].owner ?? seatResults[s][1]);
      if (isBooked && !addressesEqual(owner, ZERO_ADDRESS)) {
        seats[s + 1] = owner;
        seatsBooked++;
      }
    }

    shows[id] = {
      id,
      movieName,
      ticketPrice,
      totalSeats,
      seatsBooked,
      organizer,
      fundsCollected: ticketPrice * BigInt(seatsBooked),
      totalWithdrawn: 0n,
      seats,
      bookingTxHashes: {},
      bookingTimestamps: {},
    };
  }

  const [balanceWei, blockNumber] = await Promise.all([
    provider.getBalance(address),
    provider.getBlockNumber(),
  ]);

  return { shows, showCount, balanceWei, blockNumber };
}

export async function callCreateShowMetaMask(
  movieName: string,
  ticketPriceWei: bigint,
  totalSeats: number,
  contractAddress = DEPLOYED_CONTRACT_ADDRESS
): Promise<string> {
  const contract = await getWriteContract(contractAddress);
  const tx = await contract.createShow(movieName, ticketPriceWei, totalSeats);
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function callBookSeatMetaMask(
  showId: number,
  seatNumber: number,
  ticketPriceWei: bigint,
  contractAddress = DEPLOYED_CONTRACT_ADDRESS
): Promise<string> {
  const contract = await getWriteContract(contractAddress);
  const tx = await contract.bookSeat(showId, seatNumber - 1, { value: ticketPriceWei });
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function callCancelTicketMetaMask(
  showId: number,
  seatNumber: number,
  contractAddress = DEPLOYED_CONTRACT_ADDRESS
): Promise<string> {
  const contract = await getWriteContract(contractAddress);
  const tx = await contract.cancelTicket(showId, seatNumber - 1);
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function callWithdrawFundsMetaMask(
  showId: number,
  contractAddress = DEPLOYED_CONTRACT_ADDRESS
): Promise<string> {
  const contract = await getWriteContract(contractAddress);
  const tx = await contract.withdrawFunds(showId);
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function callRemoveShowMetaMask(
  showId: number,
  contractAddress = DEPLOYED_CONTRACT_ADDRESS
): Promise<string> {
  const contract = await getWriteContract(contractAddress);
  const tx = await contract.removeShow(showId);
  const receipt = await tx.wait();
  return receipt?.hash ?? tx.hash;
}

export async function signOrganizerVerification(
  organizerLabel: string
): Promise<{ address: string; signature: string }> {
  if (!hasInjectedWallet() || !window.ethereum) {
    throw new Error('MetaMask is not installed.');
  }
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const message = `Marquee Organizer Verification\nAddress: ${address}\nCinema / Organizer: ${organizerLabel}`;
  const signature = await signer.signMessage(message);
  return { address, signature };
}
