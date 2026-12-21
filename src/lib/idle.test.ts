import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIdleLock } from "./idle";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const make = () => {
  const onWarn = vi.fn();
  const onLock = vi.fn();
  const lock = createIdleLock({ timeoutMs: 60_000, warnMs: 10_000, onWarn, onLock });
  return { lock, onWarn, onLock };
};

describe("createIdleLock", () => {
  it("locks exactly once after the timeout", () => {
    const { onLock } = make();
    vi.advanceTimersByTime(59_000);
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3_000);
    vi.advanceTimersByTime(120_000);
    expect(onLock).toHaveBeenCalledTimes(1);
  });
  it("touch() restarts the countdown", () => {
    const { lock, onLock } = make();
    vi.advanceTimersByTime(50_000);
    lock.touch();
    vi.advanceTimersByTime(50_000);
    expect(onLock).not.toHaveBeenCalled();
    vi.advanceTimersByTime(11_000);
    expect(onLock).toHaveBeenCalledTimes(1);
  });
  it("warns with the seconds left before locking, and stops warning after extend()", () => {
    const { lock, onWarn } = make();
    vi.advanceTimersByTime(50_000);
    expect(onWarn).toHaveBeenCalled();
    expect(onWarn.mock.calls[0][0]).toBeLessThanOrEqual(10);
    expect(onWarn.mock.calls[0][0]).toBeGreaterThan(0);
    onWarn.mockClear();
    lock.extend();
    vi.advanceTimersByTime(5_000);
    expect(onWarn).not.toHaveBeenCalled();
  });
  it("does not warn early", () => {
    const { onWarn } = make();
    vi.advanceTimersByTime(40_000);
    expect(onWarn).not.toHaveBeenCalled();
  });
  it("stop() cancels everything", () => {
    const { lock, onLock, onWarn } = make();
    lock.stop();
    vi.advanceTimersByTime(300_000);
    expect(onLock).not.toHaveBeenCalled();
    expect(onWarn).not.toHaveBeenCalled();
  });
});
