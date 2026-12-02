import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationSchema>;

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export function buildPagination(
  data: unknown[],
  total: number,
  page: number,
  limit: number
): { data: unknown[]; meta: PaginatedResponse<unknown>["meta"] } {
  const totalPages = Math.ceil(total / limit);
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

export function getOffset(page: number, limit: number): number {
  return (page - 1) * limit;
}

export function buildRange(page: number, limit: number): { from: number; to: number } {
  const from = getOffset(page, limit);
  const to = from + limit - 1;
  return { from, to };
}
