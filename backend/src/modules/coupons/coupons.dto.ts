import { z } from "zod";
import { paginationSchema } from "../../common/utils/pagination";

export const validateCouponSchema = z.object({
  code: z.string().min(1).max(50).transform((s) => s.toUpperCase().trim()),
  plan: z.enum(["link_pro", "dm_starter", "creator", "creator_pro", "agency"]),
  amount: z.number().int().min(0),
  country: z.string().length(2).default("IN"),
});

export const listCouponsSchema = paginationSchema;
export type ListCouponsQuery = z.infer<typeof listCouponsSchema>;
