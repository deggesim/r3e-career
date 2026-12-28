import { afterEach, expect, it, vi } from "vitest";
import { launchRace, MENU } from "./launcher";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ["sends a race that is still wanted", true],
  ["sends nothing when the race was cancelled while the menu opened", false],
])("%s", async (_case, stillWanted) => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let wanted = true;
  // Read only to send something: without an address nothing leaves this test
  const debuggerUrl = vi.fn(() => undefined);
  const page = { type: "page", url: MENU };
  Object.defineProperty(page, "webSocketDebuggerUrl", { get: debuggerUrl });
  vi.stubGlobal("fetch", async () => {
    wanted = stillWanted;
    return { json: async () => [page] };
  });

  await launchRace("rrre://run", [], () => wanted);
  expect(debuggerUrl).toHaveBeenCalledTimes(stillWanted ? 1 : 0);
});
