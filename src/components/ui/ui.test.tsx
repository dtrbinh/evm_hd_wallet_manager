// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { Input } from "./Input";
import { Pill } from "./Pill";
import { Tabs } from "./Tabs";
import { ToastProvider, useToast } from "./Toast";

afterEach(cleanup);

describe("text safety", () => {
  it("renders hostile strings as text, never as markup", () => {
    const { container } = render(<Pill>{"<img src=x onerror=alert(1)>"}</Pill>);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("Button", () => {
  it("is disabled and announced busy while loading, and ignores clicks", () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Send</Button>);
    const b = screen.getByRole("button", { name: /send/i });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute("aria-busy", "true");
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Input", () => {
  it("links label, hint and error to the field and marks it invalid", () => {
    render(<Input label="Amount" hint="In ETH" error="Enter an amount" />);
    const field = screen.getByLabelText("Amount");
    expect(field).toHaveAttribute("aria-invalid", "true");
    const described = field.getAttribute("aria-describedby")!.split(" ");
    const text = described.map((id) => document.getElementById(id)?.textContent).join(" ");
    expect(text).toContain("In ETH");
    expect(text).toContain("Enter an amount");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an amount");
  });
  it("is not invalid without an error", () => {
    render(<Input label="Amount" />);
    expect(screen.getByLabelText("Amount")).not.toHaveAttribute("aria-invalid", "true");
  });
});

function DialogHarness({ dismissible = true }: { dismissible?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Confirm" dismissible={dismissible}>
        <button>first</button>
        <button>last</button>
      </Dialog>
    </>
  );
}

describe("Dialog", () => {
  it("is labelled, moves focus in, closes on Escape and returns focus to the trigger", () => {
    render(<DialogHarness />);
    const trigger = screen.getByRole("button", { name: "open" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Confirm" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it("does not close on Escape when it is not dismissible (e.g. while funds are moving)", () => {
    render(<DialogHarness dismissible={false} />);
    fireEvent.click(screen.getByRole("button", { name: "open" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("keeps Tab inside the dialog", () => {
    render(<DialogHarness />);
    fireEvent.click(screen.getByRole("button", { name: "open" }));
    const last = screen.getByRole("button", { name: "last" });
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).not.toBe(screen.getByRole("button", { name: "open" }));
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
  });
});

describe("Toast", () => {
  function Fire() {
    const toast = useToast();
    return <button onClick={() => toast("Copied", "success")}>fire</button>;
  }
  it("announces in a polite live region and clears itself", () => {
    vi.useFakeTimers();
    render(<ToastProvider><Fire /></ToastProvider>);
    fireEvent.click(screen.getByText("fire"));
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText("Copied")).toBeNull();
    vi.useRealTimers();
  });
});

describe("Tabs", () => {
  const tabs = [
    { id: "a", label: "Alpha" },
    { id: "b", label: "Beta" },
    { id: "c", label: "Gamma" },
  ];
  it("exposes tab semantics and moves with arrow keys (wrapping)", () => {
    const onChange = vi.fn();
    render(<Tabs label="Mode" tabs={tabs} value="a" onChange={onChange} />);
    expect(screen.getByRole("tablist", { name: "Mode" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Alpha" }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("b");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Alpha" }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("c");
  });
});
