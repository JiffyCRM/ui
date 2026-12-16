import assert from "node:assert/strict";
import test from "node:test";

import {
  filterPermissionGroups,
  groupPermissions,
  permissionDisplayLabel,
  permissionGroupKey,
  permissionGroupLabel,
  permissionShortLabel,
} from "./permissions";

test("permissionGroupKey uses the first two segments for 3+ segment codes", () => {
  assert.equal(permissionGroupKey("org.members.read"), "org.members");
  assert.equal(permissionGroupKey("entity.field.create"), "entity.field");
  assert.equal(permissionGroupKey("org.agents.execute"), "org.agents");
});

test("permissionGroupKey collapses every email.* code into one category", () => {
  assert.equal(permissionGroupKey("email.mailbox.read"), "email");
  assert.equal(permissionGroupKey("email.mailbox.manage"), "email");
  assert.equal(permissionGroupKey("email.message.send"), "email");
  assert.equal(permissionGroupKey("email.tag.manage"), "email");
  assert.equal(permissionGroupKey("email.sensitive.read"), "email");
});

test("permissionGroupKey uses the single segment for 2-segment codes", () => {
  assert.equal(permissionGroupKey("record.create"), "record");
  assert.equal(permissionGroupKey("custom"), "custom");
});

test("permissionGroupLabel has curated labels and a humanised fallback", () => {
  assert.equal(permissionGroupLabel("org.llm_keys"), "LLM Keys");
  assert.equal(permissionGroupLabel("entity.definition"), "Entity Definitions");
  assert.equal(permissionGroupLabel("record"), "Records");
  assert.equal(permissionGroupLabel("email"), "Email");
  assert.equal(permissionGroupLabel("future.billing"), "Future Billing");
  assert.equal(permissionGroupLabel("future"), "Future");
});

test("permissionDisplayLabel prefers the description, falls back to the action", () => {
  assert.equal(
    permissionDisplayLabel({ code: "org.members.manage", description: "Manage members" }),
    "Manage members",
  );
  assert.equal(
    permissionDisplayLabel({ code: "record.create", description: "  " }),
    "Create",
  );
});

test("permissionShortLabel derives a short action name from the code", () => {
  const label = (code: string) => permissionShortLabel({ code, description: "" });
  assert.equal(label("email.tag.manage"), "Manage email tags");
  assert.equal(label("email.mailbox.read"), "Read email mailboxes");
  assert.equal(label("email.message.send"), "Send email messages");
  assert.equal(label("email.association.manage"), "Manage email associations");
  assert.equal(label("email.sensitive.read"), "Read sensitive email");
  assert.equal(label("email.sensitivity.manage"), "Manage email sensitivity");
  assert.equal(label("record.create"), "Create records");
  assert.equal(label("record.read"), "Read records");
  assert.equal(label("entity.definition.read"), "Read entity definitions");
  assert.equal(label("entity.field.delete"), "Delete entity fields");
  assert.equal(label("org.members.manage"), "Manage members");
  assert.equal(label("org.organization.update"), "Update organization");
  assert.equal(label("org.roles.assign"), "Assign roles");
  assert.equal(label("org.llm_keys.read"), "Read LLM keys");
  assert.equal(label("org.agents.execute"), "Execute agents");
  // Unknown future codes still derive sensibly.
  assert.equal(label("billing.invoice.create"), "Create billing invoices");
});

test("groupPermissions groups a realistic catalogue in first-seen order", () => {
  const groups = groupPermissions([
    { code: "email.message.read", description: "Read messages" },
    { code: "email.message.send", description: "Send messages" },
    { code: "org.members.read", description: "View members" },
    { code: "record.create", description: "Create records" },
    { code: "email.tag.manage", description: "Manage tags" },
  ]);

  assert.deepEqual(
    groups.map((g) => g.key),
    ["email", "org.members", "record"],
  );
  assert.deepEqual(
    groups[0].permissions.map((p) => p.code),
    ["email.message.read", "email.message.send", "email.tag.manage"],
  );
  assert.equal(groups[0].label, "Email");
});

test("filterPermissionGroups matches code, description, and group label", () => {
  const groups = groupPermissions([
    { code: "email.mailbox.read", description: "View connected mailboxes" },
    { code: "email.message.read", description: "Read ordinary email messages" },
    { code: "org.members.read", description: "View organization members" },
  ]);

  // By description (within the collapsed Email group)
  assert.deepEqual(
    filterPermissionGroups(groups, "mailbox").map((g) => g.key),
    ["email"],
  );
  // By code fragment
  assert.deepEqual(
    filterPermissionGroups(groups, "members.read").map((g) => g.key),
    ["org.members"],
  );
  // By group label keeps the whole group
  const byLabel = filterPermissionGroups(groups, "email");
  assert.equal(byLabel.length, 1);
  assert.equal(byLabel[0].key, "email");
  assert.equal(byLabel[0].permissions.length, 2);

  // Empty query returns everything; unmatched query returns nothing
  assert.equal(filterPermissionGroups(groups, "  ").length, 2);
  assert.deepEqual(filterPermissionGroups(groups, "zzz"), []);
});
