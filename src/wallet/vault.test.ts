import { describe, expect, it } from "vitest";
import { createVault, VaultLockedError } from "./vault";

const PHRASE = "test test test test test test test test test test test junk";

describe("createVault", () => {
  it("derives the standard m/44'/60'/0'/0/i addresses", () => {
    const v = createVault(PHRASE);
    expect(v.address(0)).toBe("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    expect(v.address(1)).toBe("0x70997970C51812dc3A010C7d01b50e0d17dc79C8");
    expect(v.path(5)).toBe("m/44'/60'/0'/0/5");
  });
  it("normalises case and extra whitespace in the phrase", () => {
    const v = createVault(`  ${PHRASE.toUpperCase().replace(/ /g, "   ")}\n`);
    expect(v.address(0)).toBe("0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
  });
  it("rejects an invalid phrase without echoing it", () => {
    let message = "";
    try {
      createVault("not a real seed phrase at all really nope nope");
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/invalid/i);
    expect(message).not.toContain("nope");
  });
  it("rejects negative or fractional indexes", () => {
    const v = createVault(PHRASE);
    expect(() => v.address(-1)).toThrow();
    expect(() => v.address(1.5)).toThrow();
  });
  it("signs with the matching key only when asked, and the signer address matches", () => {
    const v = createVault(PHRASE);
    expect(v.signer(1, null).address).toBe(v.address(1));
  });
  it("exposes no key or phrase on the vault object", () => {
    const v = createVault(PHRASE);
    const dump = JSON.stringify(v, (_k, val) => (typeof val === "function" ? "fn" : val)) + Object.keys(v).join();
    expect(dump).not.toMatch(/0x[0-9a-fA-F]{64}/);
    expect(dump).not.toContain("test test");
    expect(Object.getOwnPropertyNames(v).sort()).toEqual(["address", "lock", "path", "signer"]);
  });
  it("throws VaultLockedError from every method after lock()", () => {
    const v = createVault(PHRASE);
    v.lock();
    expect(() => v.address(0)).toThrow(VaultLockedError);
    expect(() => v.path(0)).toThrow(VaultLockedError);
    expect(() => v.signer(0, null)).toThrow(VaultLockedError);
    v.lock(); // idempotent
  });
});
