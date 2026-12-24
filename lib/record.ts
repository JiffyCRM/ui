import "server-only";

import { resolveOrchestraAddr } from "./orchestra-addr";
import {
  callOrchestra,
  createRecordViaOrchestra,
  deleteRecordViaOrchestra,
  getOrganizationRecordsViaOrchestra,
  getRecordViaOrchestra,
  listFilterableFieldsViaOrchestra,
  updateRecordViaOrchestra,
} from "./orchestra";

export type RecordData = Record<string, unknown>;

export type CrmRecord = {
  id: string;
  organization_id: string;
  entity_definition_id: string;
  data: RecordData;
  owner_id: string;
  creator_id: string;
  created_at: string;
  updated_at: string;
};

export type RecordFilter = {
  field: string;
  op: string;
  value?: unknown;
};

export type RecordSort = {
  field: string;
  direction: "asc" | "desc";
};

export type FilterableField = {
  name: string;
  display_name: string;
  field_type: string;
  operators: string[];
  enum_options: string[];
  is_sensitive: boolean;
};

export type ListRecordsInput = {
  entityDefinitionId: string;
  filters?: RecordFilter[];
  sort?: RecordSort[];
  limit?: number;
  offset?: number;
};

export type ListRecordsResult = {
  records: CrmRecord[];
  total_count: number;
};

export class RecordError extends Error {
  readonly grpcCode: number;
  readonly detail?: string;

  constructor(grpcCode: number, detail?: string) {
    super(
      detail
        ? `record request failed with gRPC code ${grpcCode}: ${detail}`
        : `record request failed with gRPC code ${grpcCode}`,
    );
    this.name = "RecordError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

function mapRecordError(grpcCode: number, detail?: string): RecordError {
  return new RecordError(grpcCode, detail);
}

/**
 * Create a record for an entity through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function createRecord(
  userId: string,
  organizationId: string,
  input: { entityDefinitionId: string; data: RecordData },
): Promise<CrmRecord> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      createRecordViaOrchestra(addr, userId, organizationId, input.entityDefinitionId, input.data),
    mapRecordError,
  );
}

/**
 * Fetch a single record by id through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function getRecord(
  userId: string,
  organizationId: string,
  recordId: string,
): Promise<CrmRecord> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => getRecordViaOrchestra(addr, userId, organizationId, recordId),
    mapRecordError,
  );
}

/**
 * Replace a record's field values through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function updateRecord(
  userId: string,
  organizationId: string,
  recordId: string,
  data: RecordData,
): Promise<CrmRecord> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => updateRecordViaOrchestra(addr, userId, organizationId, recordId, data),
    mapRecordError,
  );
}

/** Delete a record through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function deleteRecord(
  userId: string,
  organizationId: string,
  recordId: string,
): Promise<void> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => deleteRecordViaOrchestra(addr, userId, organizationId, recordId),
    mapRecordError,
  );
}

/** List records for an entity through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function listRecords(
  userId: string,
  organizationId: string,
  input: ListRecordsInput,
): Promise<ListRecordsResult> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      getOrganizationRecordsViaOrchestra(
        addr,
        userId,
        organizationId,
        input.entityDefinitionId,
        {
          filters: input.filters,
          sort: input.sort,
          limit: input.limit,
          offset: input.offset,
        },
      ).then((data) => ({ records: data.records, total_count: data.totalCount })),
    mapRecordError,
  );
}

/** List the fields and operators the backend allows for filtering through Orchestra. Requires ORCHESTRA_ADDR to be set. */
export async function listFilterableFields(
  userId: string,
  organizationId: string,
  entityDefinitionId: string,
): Promise<FilterableField[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => listFilterableFieldsViaOrchestra(addr, userId, organizationId, entityDefinitionId),
    mapRecordError,
  );
}
