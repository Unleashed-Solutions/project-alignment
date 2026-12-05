"use server";

import { revalidatePath } from "next/cache";
import { persistLeadReview } from "@/lib/lead-reviews.server";

export async function saveLeadReview(fd: FormData) {
  const result = await persistLeadReview(fd);
  if (result.ok) revalidatePath("/lead-finder");
  return result;
}
