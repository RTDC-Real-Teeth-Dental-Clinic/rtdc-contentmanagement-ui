import { adminClient } from "../../core/api/adminClient";
import type {
  RelationItemDto,
  RelationResponseDto,
  CreateRelationBodyDto,
} from "./types";

export const relationsApi = {
  /**
   * GET /api/{siteSlug}/{schemaSlug}/{parentId}/relations
   * Returns all relations enriched with child entry data.
   */
  list: (
    siteSlug: string,
    schemaSlug: string,
    parentId: string,
    params?: { relationName?: string },
  ): Promise<RelationItemDto[]> =>
    adminClient
      .get<RelationItemDto[]>(
        `/api/admin/content/${siteSlug}/${schemaSlug}/${parentId}/relations`,
        { params },
      )
      .then((r) => r.data),

  /**
   * POST /api/{siteSlug}/{schemaSlug}/{parentId}/relations
   * Creates a link between the parent and a child entry.
   */
  create: (
    siteSlug: string,
    schemaSlug: string,
    parentId: string,
    dto: CreateRelationBodyDto,
  ): Promise<RelationResponseDto> =>
    adminClient
      .post<RelationResponseDto>(
        `/api/admin/content/${siteSlug}/${schemaSlug}/${parentId}/relations`,
        dto,
      )
      .then((r) => r.data),

  /**
   * DELETE /api/{siteSlug}/{schemaSlug}/{parentId}/relations/{relationId}
   * Removes (unlinks) a relation by its record ID.
   */
  delete: (
    siteSlug: string,
    schemaSlug: string,
    parentId: string,
    relationId: string,
  ): Promise<void> =>
    adminClient
      .delete(
        `/api/admin/content/${siteSlug}/${schemaSlug}/${parentId}/relations/${relationId}`,
      )
      .then(() => undefined),
};
