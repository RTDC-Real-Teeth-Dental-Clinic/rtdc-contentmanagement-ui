import { adminClient } from "../../core/api/adminClient";
import type {
  ContentEntryResponseDto,
  PagedContentResultDto,
  CreateContentEntryDto,
  UpdateContentEntryDto,
  CreateLocalizationDto,
} from "./types";

export const contentApi = {
  getEntries: (
    siteSlug: string,
    schemaSlug: string,
    params: {
      page?: number;
      pageSize?: number;
      locale?: string;
      status?: string;
    },
  ) => {
    const client = adminClient;
    return client
      .get<PagedContentResultDto>(`/api/admin/content/${siteSlug}/${schemaSlug}`, { params })
      .then((r) => r.data);
  },

  getEntry: (
    siteSlug: string,
    schemaSlug: string,
    id: string,
  ) => {
    const client = adminClient;
    return client
      .get<ContentEntryResponseDto>(`/api/admin/content/${siteSlug}/${schemaSlug}/${id}`)
      .then((r) => r.data);
  },

  create: (
    siteSlug: string,
    schemaSlug: string,
    dto: CreateContentEntryDto,
  ) => {
    const client = adminClient;
    return client
      .post<ContentEntryResponseDto>(`/api/admin/content/${siteSlug}/${schemaSlug}`, dto)
      .then((r) => r.data);
  },

  update: (
    siteSlug: string,
    schemaSlug: string,
    id: string,
    dto: UpdateContentEntryDto,
  ) => {
    const client = adminClient;
    return client
      .put<ContentEntryResponseDto>(`/api/admin/content/${siteSlug}/${schemaSlug}/${id}`, dto)
      .then((r) => r.data);
  },

  delete: (
    siteSlug: string,
    schemaSlug: string,
    id: string,
  ) => {
    const client = adminClient;
    return client.delete(`/api/admin/content/${siteSlug}/${schemaSlug}/${id}`);
  },

  createLocalization: (
    siteSlug: string,
    schemaSlug: string,
    id: string,
    dto: CreateLocalizationDto,
  ) => {
    const client = adminClient;
    return client
      .post<ContentEntryResponseDto>(
        `/api/admin/content/${siteSlug}/${schemaSlug}/${id}/localizations`,
        dto,
      )
      .then((r) => r.data);
  },

  getLocalizations: (
    siteSlug: string,
    schemaSlug: string,
    id: string,
  ) => {
    const client = adminClient;
    return client
      .get<
        ContentEntryResponseDto[]
      >(`/api/admin/content/${siteSlug}/${schemaSlug}/${id}/localizations`)
      .then((r) => r.data);
  },

};
