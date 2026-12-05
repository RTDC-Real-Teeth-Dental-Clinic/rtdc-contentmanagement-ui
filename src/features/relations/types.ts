import type { components } from '../../core/api/generated/api';

// ── Relations ──────────────────────────────────────────────────────────────────

export type RelationType = components['schemas']['RelationResponseDto']['relationType'];

/**
 * A single relation record returned by GET /{parentId}/relations.
 * Carries the child entry's data inline so the UI can display labels
 * without an additional round-trip.
 */
export type RelationItemDto = components['schemas']['RelationItemResponseDto'];

/**
 * Body sent to POST /{parentId}/relations.
 * parentId comes from the route, not the body.
 */
export type CreateRelationBodyDto = components['schemas']['CreateRelationFromEntryDto'];

/** Raw creation response from the server. */
export type RelationResponseDto = components['schemas']['RelationResponseDto'];
