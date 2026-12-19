import assert from "node:assert/strict";
import test from "node:test";

import type { AuditEntry } from "./log";
import { renderEntry } from "./log-render";

const ACTOR = "11111111-2222-3333-4444-555555555555";
const TARGET = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const ENTITY = "99999999-8888-7777-6666-555555555555";
const FIELD = "44444444-3333-2222-1111-000000000000";
const ROLE = "abcdef01-1234-5678-9abc-def012345678";

function entry(partial: Partial<AuditEntry>): AuditEntry {
  return {
    organization_id: "org",
    actor_id: ACTOR,
    event_type: partial.event_type ?? "create-organization",
    entity_ids: [],
    record_ids: [],
    field_ids: [],
    role_ids: [],
    target_user_ids: [],
    is_agentic: false,
    created_at: "2026-12-19T12:00:00.000Z",
    ...partial,
  };
}

const users = new Map<string, string>([[ACTOR, "Alice"], [TARGET, "Bob"]]);
const userResolver = (id: string) => users.get(id) ?? null;
const entityResolver = (id: string) => (id === ENTITY ? "Account" : null);
const roleResolver = (id: string) => (id === ROLE ? "Ops" : null);

test("create-entity sentence with resolved names", () => {
  const rendered = renderEntry(
    entry({ event_type: "create-entity", entity_ids: [ENTITY] }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice created Account");
  assert.deepEqual(rendered.ids, [ACTOR, ENTITY]);
});

test("create-record renders records as 'a record'", () => {
  const rendered = renderEntry(
    entry({
      event_type: "create-record",
      entity_ids: [ENTITY],
      record_ids: ["12345678-1234-1234-1234-123456789abc"],
    }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice created a record for Account");
});

test("agentic entries append 'via an agent'", () => {
  const rendered = renderEntry(
    entry({ event_type: "reorder-roles", is_agentic: true }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice reordered roles via an agent");
  assert.equal(rendered.is_agentic, true);
});

test("deleted user falls back to a short-id label", () => {
  const rendered = renderEntry(
    entry({
      event_type: "remove-member",
      target_user_ids: ["deadbeef-dead-beef-dead-beefdeadbeef"],
    }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice kicked Deleted user (deadbeef)");
  assert.deepEqual(rendered.ids, [ACTOR, "deadbeef-dead-beef-dead-beefdeadbeef"]);
});

test("deleted entity/role fall back to short-id labels", () => {
  const entity = renderEntry(
    entry({ event_type: "update-entity", entity_ids: ["cafe0000-0000-0000-0000-000000000000"] }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(entity.text, "Alice updated Deleted entity (cafe0000)");

  const role = renderEntry(
    entry({ event_type: "create-role", role_ids: [ROLE] }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(role.text, "Alice created Ops");
});

test("assign-roles renders all roles and targets", () => {
  const rendered = renderEntry(
    entry({
      event_type: "assign-roles",
      role_ids: [ROLE],
      target_user_ids: [TARGET],
    }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice assigned Ops to Bob");
});

test("create-field sentence includes entity and field names", () => {
  // The route passes one resolver for both entity and field ids.
  const subjects = new Map<string, string>([[ENTITY, "Account"], [FIELD, "Email"]]);
  const combined = (id: string) => subjects.get(id) ?? null;
  const rendered = renderEntry(
    entry({
      event_type: "create-field",
      entity_ids: [ENTITY],
      field_ids: [FIELD],
    }),
    userResolver,
    combined,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice created Email on Account");
});

test("unknown event type renders actor plus event", () => {
  const rendered = renderEntry(
    entry({ event_type: "mystery-thing" }),
    userResolver,
    entityResolver,
    roleResolver,
  );
  assert.equal(rendered.text, "Alice performed mystery-thing");
});
