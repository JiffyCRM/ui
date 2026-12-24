import "server-only";

import {
  callOrchestra,
  createEntityViaOrchestra,
  createFieldViaOrchestra,
  deleteEntityViaOrchestra,
  deleteFieldViaOrchestra,
  getOrganizationEntitiesViaOrchestra,
  listEntitiesViaOrchestra,
  listFieldsViaOrchestra,
  updateEntityViaOrchestra,
  updateFieldViaOrchestra,
} from "./orchestra";
import { resolveOrchestraAddr } from "./orchestra-addr";

export type EntityDefinition = {
  id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type FieldDefinition = {
  id: string;
  entity_id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description: string;
  field_type: string;
  is_required: boolean;
  is_unique: boolean;
  is_sensitive: boolean;
  is_default: boolean;
  enum_options: string[];
  reference_entity_id: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

// Reserved names live in a server-only-free module so the client-side entity
// dialogs can share them; re-exported here for the API routes.
export { FIELD_TYPE_NAMES } from "./field-types";

export class EntityError extends Error {
  readonly grpcCode: number;
  readonly detail?: string;

  constructor(grpcCode: number, detail?: string) {
    super(
      detail
        ? `entity request failed with gRPC code ${grpcCode}: ${detail}`
        : `entity request failed with gRPC code ${grpcCode}`,
    );
    this.name = "EntityError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

function mapEntityError(grpcCode: number, detail?: string): EntityError {
  return new EntityError(grpcCode, detail);
}

/** List entity definitions for an organization through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function listEntities(
  userId: string,
  organizationId: string,
): Promise<EntityDefinition[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => listEntitiesViaOrchestra(addr, userId, organizationId),
    mapEntityError,
  );
}

/** List field definitions for one entity through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function listFields(
  userId: string,
  organizationId: string,
  entityId: string,
): Promise<FieldDefinition[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => listFieldsViaOrchestra(addr, userId, organizationId, entityId),
    mapEntityError,
  );
}

/** Create a new entity definition through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function createEntity(
  userId: string,
  organizationId: string,
  input: { name: string; displayName: string; description: string },
): Promise<EntityDefinition> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      createEntityViaOrchestra(addr, userId, organizationId, {
        name: input.name,
        displayName: input.displayName,
        description: input.description,
      }).then((r) => ({
        id: r.id,
        organization_id: r.organization_id,
        name: r.name,
        display_name: r.display_name,
        description: r.description,
        is_default: r.is_default,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    mapEntityError,
  );
}

/**
 * Delete an entity definition through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function deleteEntity(
  userId: string,
  organizationId: string,
  entityId: string,
): Promise<void> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => deleteEntityViaOrchestra(addr, userId, organizationId, entityId),
    mapEntityError,
  );
}

/**
 * Update an entity definition's display name and/or description through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function updateEntity(
  userId: string,
  organizationId: string,
  entityId: string,
  input: { displayName?: string; description?: string },
): Promise<EntityDefinition> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      updateEntityViaOrchestra(addr, userId, organizationId, entityId, {
        displayName: input.displayName,
        description: input.description,
      }).then((r) => ({
        id: r.id,
        organization_id: r.organization_id,
        name: r.name,
        display_name: r.display_name,
        description: r.description,
        is_default: r.is_default,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    mapEntityError,
  );
}

/** Create a new field definition on an entity through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function createField(
  userId: string,
  organizationId: string,
  input: {
    entityId: string;
    name: string;
    displayName: string;
    description: string;
    fieldType: string;
    isRequired: boolean;
    isUnique: boolean;
    isSensitive: boolean;
    enumOptions: string[];
    referenceEntityId: string;
    sortOrder: number;
  },
): Promise<FieldDefinition> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      createFieldViaOrchestra(addr, userId, organizationId, input.entityId, {
        name: input.name,
        displayName: input.displayName,
        description: input.description,
        fieldType: input.fieldType,
        isRequired: input.isRequired,
        isUnique: input.isUnique,
        isSensitive: input.isSensitive,
        enumOptions: input.enumOptions,
        referenceEntityId: input.referenceEntityId,
        sortOrder: input.sortOrder,
      }).then((r) => ({
        id: r.id,
        entity_id: r.entity_id,
        organization_id: r.organization_id,
        name: r.name,
        display_name: r.display_name,
        description: r.description,
        field_type: r.field_type,
        is_required: r.is_required,
        is_unique: r.is_unique,
        is_sensitive: r.is_sensitive,
        is_default: r.is_default,
        enum_options: r.enum_options,
        reference_entity_id: r.reference_entity_id,
        sort_order: r.sort_order,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    mapEntityError,
  );
}

/**
 * Update a field's editable attributes through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function updateField(
  userId: string,
  organizationId: string,
  fieldId: string,
  input: {
    displayName?: string;
    description?: string;
    isRequired?: boolean;
    isUnique?: boolean;
    isSensitive?: boolean;
    enumOptions?: string[];
    sortOrder?: number;
  },
): Promise<FieldDefinition> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      updateFieldViaOrchestra(addr, userId, organizationId, fieldId, {
        displayName: input.displayName,
        description: input.description,
        isRequired: input.isRequired,
        isUnique: input.isUnique,
        isSensitive: input.isSensitive,
        enumOptions: input.enumOptions,
        sortOrder: input.sortOrder,
      }).then((r) => ({
        id: r.id,
        entity_id: r.entity_id,
        organization_id: r.organization_id,
        name: r.name,
        display_name: r.display_name,
        description: r.description,
        field_type: r.field_type,
        is_required: r.is_required,
        is_unique: r.is_unique,
        is_sensitive: r.is_sensitive,
        is_default: r.is_default,
        enum_options: r.enum_options,
        reference_entity_id: r.reference_entity_id,
        sort_order: r.sort_order,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    mapEntityError,
  );
}

/** Delete a field definition through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function deleteField(
  userId: string,
  organizationId: string,
  fieldId: string,
): Promise<void> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => deleteFieldViaOrchestra(addr, userId, organizationId, fieldId),
    mapEntityError,
  );
}

export type EntityWithFields = EntityDefinition & { fields: FieldDefinition[] };

/**
 * Fetch every entity definition for an organization together with its
 * fields through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function getOrganizationEntitiesJson(
  userId: string,
  organizationId: string,
): Promise<{ entities: EntityWithFields[]; json: string }> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => getOrganizationEntitiesViaOrchestra(addr, userId, organizationId),
    mapEntityError,
  );
}
