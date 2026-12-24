import assert from "node:assert/strict";
import test from "node:test";

import { resolveOrchestraAddr } from "./orchestra-addr";

// Orchestra strangler switch: unset ORCHESTRA_ADDR keeps the direct
// domain-service path; a set value routes reads through Orchestra.

test("orchestra addr: undefined when unset or blank (direct path stays live)", () => {
  assert.equal(resolveOrchestraAddr({}), undefined);
  assert.equal(resolveOrchestraAddr({ ORCHESTRA_ADDR: "" }), undefined);
  assert.equal(resolveOrchestraAddr({ ORCHESTRA_ADDR: "   " }), undefined);
});

test("orchestra addr: trims and preserves host:port", () => {
  assert.equal(
    resolveOrchestraAddr({ ORCHESTRA_ADDR: "  orchestra:50061  " }),
    "orchestra:50061",
  );
});

test("orchestra addr: rewrites localhost to 127.0.0.1 like the domain clients", () => {
  assert.equal(
    resolveOrchestraAddr({ ORCHESTRA_ADDR: "localhost:50061" }),
    "127.0.0.1:50061",
  );
});
