import { createPublicClient, formatEther, http, type Address } from "viem";
import { mainnet } from "viem/chains";

type WalletInput =
  | { label: string; ens: string }
  | { label: string; address: Address };

type WalletRow = {
  label: string;
  address: string;
  balance: string;
  value: string;
};

async function getEthUsdPrice(): Promise<number | null> {
  try {
    const response = await fetch(
      "https://min-api.cryptocompare.com/data/price?fsym=ETH&tsyms=USD",
    );
    if (!response.ok) return null;

    const data = (await response.json()) as { USD?: number };
    if (typeof data.USD !== "number") return null;

    return data.USD;
  } catch {
    return null;
  }
}

function formatUsdValue(balanceEth: string, ethUsdPrice: number | null): string {
  if (ethUsdPrice === null) return "N/A (price feed failed)";
  const usd = parseFloat(balanceEth) * ethUsdPrice;
  return `~ $${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function printTable(title: string, headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => row[index]?.length ?? 0)),
  );

  const border = (left: string, mid: string, right: string, fill: string) => {
    const line = widths.map((width) => fill.repeat(width + 2)).join(mid);
    console.log(`${left}${line}${right}`);
  };

  const printRow = (cells: string[]) => {
    const line = cells
      .map((cell, index) => ` ${cell.padEnd(widths[index])} `)
      .join("│");
    console.log(`│${line}│`);
  };

  const totalWidth =
    widths.reduce((sum, width) => sum + width + 2, 0) + widths.length - 1;

  console.log(`┌${"─".repeat(totalWidth)}┐`);
  console.log(`│ ${title.padEnd(totalWidth - 1)}│`);
  border("├", "┼", "┤", "─");
  printRow(headers);
  border("├", "┼", "┤", "─");
  for (const row of rows) {
    printRow(row);
  }
  border("└", "┴", "┘", "─");
}

async function resolveWallet(
  client: ReturnType<typeof createPublicClient>,
  wallet: WalletInput,
  ethUsdPrice: number | null,
): Promise<WalletRow> {
  try {
    let address: Address | null = null;

    if ("ens" in wallet) {
      address = await client.getEnsAddress({ name: wallet.ens });
      if (!address) {
        return {
          label: wallet.label,
          address: "N/A (ENS failed)",
          balance: "—",
          value: "—",
        };
      }
    } else {
      address = wallet.address;
    }

    const balance = await client.getBalance({ address });
    const balanceEth = formatEther(balance);

    return {
      label: wallet.label,
      address,
      balance: `${parseFloat(balanceEth).toLocaleString("en-US", { maximumFractionDigits: 6 })} ETH`,
      value: formatUsdValue(balanceEth, ethUsdPrice),
    };
  } catch {
    return {
      label: wallet.label,
      address: "N/A (ENS failed)",
      balance: "—",
      value: "—",
    };
  }
}

async function main() {
  const client = createPublicClient({
    chain: mainnet,
    transport: http("https://ethereum-rpc.publicnode.com"),
  });

  const wallets: WalletInput[] = [
    { label: "vitalik.eth", ens: "vitalik.eth" },
    { label: "binance7.eth", ens: "binance7.eth" },
    {
      label: "beacon-deposit",
      address: "0x00000000219ab540356cBB839Cbe05303d7705Fa",
    },
  ];

  const ethUsdPrice = await getEthUsdPrice();
  const rows: WalletRow[] = [];

  for (const wallet of wallets) {
    rows.push(await resolveWallet(client, wallet, ethUsdPrice));
  }

  printTable(
    "Day 1 · On-chain Hello World",
    ["Label", "Address", "Balance", "Value"],
    rows.map((row) => [row.label, row.address, row.balance, row.value]),
  );
}

main().catch(console.error);
