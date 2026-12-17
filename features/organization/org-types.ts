export interface Organization {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Member {
  organization_id: string;
  internal_id: string;
  name: string | null;
  avatar_url: string | null;
  status: string;
  joined_at: string;
  roles: Role[];
  highest_position: number;
  created_at: string;
  updated_at: string;
}

export interface Role {
  role_id: string;
  organization_id: string;
  name: string;
  position: number;
  is_everyone: boolean;
  is_default: boolean;
  color: string;
  hoist: boolean;
  mentionable: boolean;
  permissions: string[];
  created_at: string;
  updated_at: string;
}