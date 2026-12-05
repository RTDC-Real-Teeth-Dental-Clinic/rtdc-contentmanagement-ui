import type { components } from '../../core/api/generated/api';

// ── Permissions ────────────────────────────────────────────────────────────────
export type ModulePermissionsDto = components['schemas']['ModulePermissionsDto'];

export const EMPTY_PERMISSIONS: ModulePermissionsDto = {
  create: false,
  read: false,
  update: false,
  delete: false,
  publish: false,
};

// Canonical modules exposed in the permission matrix
export const PERMISSION_MODULES = [
  { key: "content", label: "Content" },
  { key: "media", label: "Media" },
  { key: "schemas", label: "Schemas" },
  { key: "websites", label: "Websites" },
  { key: "users", label: "Admin Users" },
  { key: "translations", label: "Translations" },
  { key: "roles", label: "Roles" },
  { key: "settings", label: "Settings" },
] as const;

export type ModuleKey = (typeof PERMISSION_MODULES)[number]["key"];

// ── Role DTOs ─────────────────────────────────────────────────────────────────
export type RoleResponseDto = components['schemas']['RoleResponseDto'];

export type CreateRoleDto = components['schemas']['CreateRoleDto'];

export type UpdateRoleDto = components['schemas']['UpdateRoleDto'];
