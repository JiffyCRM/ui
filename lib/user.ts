import "server-only";

import { callOrchestra, deleteUserProfileViaOrchestra, getUserProfileViaOrchestra, upsertUserProfileViaOrchestra } from "./orchestra";
import { resolveOrchestraAddr } from "./orchestra-addr";

export type UserProfile = {
  internal_id: string;
  name: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
};

export type UpsertUserRequest = {
  name: string;
  avatar_url?: string;
};

export class UserError extends Error {
  readonly grpcCode: number;
  readonly detail?: string;

  constructor(grpcCode: number, detail?: string) {
    super(
      detail
        ? `user request failed with gRPC code ${grpcCode}: ${detail}`
        : `user request failed with gRPC code ${grpcCode}`,
    );
    this.name = "UserError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

function mapUserError(grpcCode: number, detail?: string): UserError {
  return new UserError(grpcCode, detail);
}

/**
 * Fetch a profile by internal id through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function getUserProfile(userId: string): Promise<UserProfile> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => getUserProfileViaOrchestra(addr, userId, userId),
    mapUserError,
  );
}

/**
 * Create or update the caller's own profile through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function upsertUserProfile(
  userId: string,
  input: UpsertUserRequest,
): Promise<UserProfile> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      upsertUserProfileViaOrchestra(addr, userId, {
        name: input.name,
        avatarUrl: input.avatar_url ?? "",
      }),
    mapUserError,
  );
}

/**
 * Soft-delete the caller's own profile through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function deleteUserProfile(userId: string): Promise<void> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => deleteUserProfileViaOrchestra(addr, userId),
    mapUserError,
  );
}
