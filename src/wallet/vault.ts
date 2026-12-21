import { HDNodeWallet, Mnemonic, type Provider, type Wallet } from "ethers";

export class VaultLockedError extends Error {
  constructor() {
    super("Vault is locked. Enter your seed phrase again.");
    this.name = "VaultLockedError";
  }
}

export type Vault = {
  address(index: number): string;
  path(index: number): string;
  /** Derives the key for this one call; the key is never kept on the vault. */
  signer(index: number, provider: Provider | null): Wallet | HDNodeWallet;
  lock(): void;
};

const pathFor = (index: number) => {
  if (!Number.isInteger(index) || index < 0) throw new Error("Wallet index must be a non-negative integer");
  return `m/44'/60'/0'/0/${index}`;
};

export function createVault(mnemonic: string): Vault {
  const phrase = mnemonic.trim().toLowerCase().split(/\s+/).join(" ");
  if (!Mnemonic.isValidMnemonic(phrase)) throw new Error("Invalid seed phrase");
  // The only reference to the phrase lives in this closure and is dropped by lock().
  let secret: string | null = phrase;

  const open = (): string => {
    if (secret === null) throw new VaultLockedError();
    return secret;
  };
  const derive = (index: number) => HDNodeWallet.fromPhrase(open(), undefined, pathFor(index));

  return {
    address: (index) => derive(index).address,
    path: (index) => {
      open();
      return pathFor(index);
    },
    signer: (index, provider) => {
      const w = derive(index);
      return provider ? w.connect(provider) : w;
    },
    lock: () => {
      secret = null;
    },
  };
}
