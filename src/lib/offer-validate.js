import { db } from "@/db";
import { categories } from "@/db/schema";
import { eq } from "@/db/query";
import { ApiError, str, num } from "@/lib/http";

export async function validateOfferBody(b) {
  const title = str(b.title, { min: 6, max: 120, label: "Offer title" });
  const description = str(b.description || "", { max: 2000, label: "Description" });
  const [cat] = await db.select().from(categories).where(eq(categories.id, Number(b.categoryId)));
  if (!cat) throw new ApiError("Select a valid category.");
  const discountType = ["PERCENT", "FLAT", "BOGO", "COMBO"].includes(b.discountType) ? b.discountType : "PERCENT";
  const discountValue = num(b.discountValue, { min: 0, max: 100000, label: "Discount value" });
  if (discountType === "PERCENT" && (discountValue < 1 || discountValue > 95)) throw new ApiError("Percentage discount must be between 1 and 95.");
  if (discountType === "FLAT" && discountValue < 1) throw new ApiError("Enter the flat discount amount.");
  const imageUrl = str(b.imageUrl || "", { min: 4, max: 2000, label: "Offer image" });
  if (!/^https?:\/\//.test(imageUrl) && !imageUrl.startsWith("/api/v1/uploads")) throw new ApiError("Offer image must be a valid image URL or upload.");
  const startsAt = b.startsAt ? new Date(b.startsAt) : new Date();
  const expiresAt = b.expiresAt ? new Date(b.expiresAt) : null;
  if (!expiresAt || isNaN(expiresAt.getTime())) throw new ApiError("Select an expiry date.");
  if (isNaN(startsAt.getTime())) throw new ApiError("Select a valid start date.");
  if (expiresAt <= startsAt) throw new ApiError("Expiry date must be after the start date.");
  if (expiresAt <= new Date()) throw new ApiError("Expiry date must be in the future.");
  const maxClaims = num(b.maxClaims, { min: 0, max: 100000, label: "Maximum claims" });
  const maxPerPhone = Math.max(1, num(b.maxPerPhone, { min: 1, max: 10, label: "Claims per phone", def: 1 }));
  const terms = str(b.terms || "", { max: 2000, label: "Terms" });
  return { title, description, categoryId: cat.id, discountType, discountValue, imageUrl, terms, startsAt, expiresAt, maxClaims, maxPerPhone };
}