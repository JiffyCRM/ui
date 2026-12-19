import assert from "node:assert/strict";
import test from "node:test";

import { buildLogFilters, type LogFilters } from "./log-types";

const base: LogFilters = {
  eventType: "",
  from: "",
  to: "",
  sort: "desc",
  involvesUser: "",
  entity: "",
  role: "",
  field: "",
  agentic: "",
};

test("buildLogFilters returns no filters when all empty", () => {
  assert.deepEqual(buildLogFilters(base), []);
});

test("buildLogFilters maps event type and subject selectors to eq", () => {
  const filters = buildLogFilters({
    ...base,
    eventType: "create-record",
    involvesUser: "user-1",
    entity: "entity-1",
    role: "role-1",
    field: "field-1",
  });
  assert.deepEqual(filters, [
    { field: "event_type", op: "eq", value: "create-record" },
    { field: "involves_user", op: "eq", value: "user-1" },
    { field: "entity", op: "eq", value: "entity-1" },
    { field: "role", op: "eq", value: "role-1" },
    { field: "field", op: "eq", value: "field-1" },
  ]);
});

test("buildLogFilters maps the date range to created_at gte/lte day bounds", () => {
  const filters = buildLogFilters({ ...base, from: "2026-01-01", to: "2026-01-31" });
  assert.deepEqual(filters, [
    { field: "created_at", op: "gte", value: "2026-01-01T00:00:00Z" },
    { field: "created_at", op: "lte", value: "2026-01-31T23:59:59Z" },
  ]);
});

test("buildLogFilters maps the agentic filter to a bool eq", () => {
  assert.deepEqual(buildLogFilters({ ...base, agentic: "true" }), [
    { field: "is_agentic", op: "eq", value: true },
  ]);
  assert.deepEqual(buildLogFilters({ ...base, agentic: "false" }), [
    { field: "is_agentic", op: "eq", value: false },
  ]);
});
