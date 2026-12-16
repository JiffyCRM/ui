import assert from "node:assert/strict";
import test from "node:test";

import { moveRoleTo } from "./role-order";

type Role = { role_id: string };

const roles = (...ids: string[]): Role[] => ids.map((role_id) => ({ role_id }));
const ids = (list: Role[]) => list.map((role) => role.role_id);

// Displayed highest-first: fixed Owner at top, fixed @everyone at bottom,
// movable segment a > b > c in between.
const isMovable = (role: Role) => ["a", "b", "c"].includes(role.role_id);
const display = () => roles("owner", "a", "b", "c", "everyone");

test("dragging the bottom movable role before the top movable role", () => {
  const next = moveRoleTo(display(), "c", "a", "before", isMovable);
  assert.deepEqual(ids(next!), ["owner", "c", "a", "b", "everyone"]);
});

test("dragging the top movable role after the bottom movable role", () => {
  const next = moveRoleTo(display(), "a", "c", "after", isMovable);
  assert.deepEqual(ids(next!), ["owner", "b", "c", "a", "everyone"]);
});

test("drops clamp to the movable segment", () => {
  // After the last movable role would collide with @everyone; it lands
  // just above it instead.
  const next = moveRoleTo(display(), "a", "c", "after", isMovable);
  assert.equal(ids(next!).at(-1), "everyone");
  assert.equal(ids(next!).at(-2), "a");
});

test("dropping next to itself is a no-op in sequence terms", () => {
  const next = moveRoleTo(display(), "a", "b", "before", isMovable);
  assert.deepEqual(ids(next!), ["owner", "a", "b", "c", "everyone"]);
});

test("fixed roles and self-drops are rejected", () => {
  assert.equal(moveRoleTo(display(), "a", "owner", "after", isMovable), null);
  assert.equal(moveRoleTo(display(), "a", "everyone", "before", isMovable), null);
  assert.equal(moveRoleTo(display(), "owner", "a", "before", isMovable), null);
  assert.equal(moveRoleTo(display(), "a", "a", "before", isMovable), null);
  assert.equal(moveRoleTo(display(), "missing", "a", "before", isMovable), null);
});
