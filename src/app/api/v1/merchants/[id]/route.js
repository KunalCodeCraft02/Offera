import { db } from "@/db";
import { merchants, categories, cities, areas, offers } from "@/db/schema";
import { and, eq, gte, lte } from "@/db/query";
import { handle, ok, readBody, ApiError, require, str } from "@/lib/http";
import { getSession, getMerchantFor } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";
import { offerQuery, shapeOffer, areaMap } from "@/lib/queries";

export const runtime = "nodejs";

async function fullMerchant(m) {
  const [row] = await db
    .select({
      id: merchants.id, businessName: merchants.businessName, ownerName: merchants.ownerName,
      phone: merchants.phone, email: merchants.email, address: merchants.address, description: merchants.description,
      logoUrl: merchants.logoUrl, coverUrl: merchants.coverUrl, lat: merchants.lat, lng: merchants.lng,
      status: merchants.status, verified: merchants.verified, plan: merchants.plan, createdAt: merchants.createdAt,
      categoryId: merchants.categoryId, cityId: merchants.cityId, areaId: merchants.areaId,
      catName: categories.name, catSlug: categories.slug, catIcon: categories.icon,
      cityName: cities.name, citySlug: cities.slug, areaName: areas.name,
    })
    .from(merchants)
    .innerJoin(categories, eq(merchants.categoryId, categories.id))
    .innerJoin(cities, eq(merchants.cityId, cities.id))
    .leftJoin(areas, eq(merchants.areaId, areas.id))
    .where(eq(merchants.id, m.id));
  return row;
}

export const GET = handle(async (req, ctx) => {
  await ensureSeeded();
  const { id } = await ctx.params;

  if (id === "me") {
    const session = require(await getSession(req), ["MERCHANT"]);
    const m = await getMerchantFor(session);
    if (!m) throw new ApiError("Merchant profile not found.", 404);
    const now = new Date();
    const myOffers = await db.select({ status: offers.status, expiresAt: offers.expiresAt }).from(offers).where(eq(offers.merchantId, m.id));
    const stats = {
      totalOffers: myOffers.length,
      activeOffers: myOffers.filter((o) => o.status === "APPROVED" && new Date(o.expiresAt) >= now).length,
      pendingOffers: myOffers.filter((o) => o.status === "PENDING_REVIEW").length,
      expiredOffers: myOffers.filter((o) => new Date(o.expiresAt) < now).length,
    };
    return ok({ merchant: await fullMerchant(m), stats });
  }

  const [m] = await db.select().from(merchants).where(eq(merchants.id, Number(id)));
  if (!m || m.status !== "APPROVED") throw new ApiError("Business not found.", 404);
  const now = new Date();
  const areasById = await areaMap();
  const rows = await offerQuery().where(
    and(eq(offers.merchantId, m.id), eq(offers.status, "APPROVED"), lte(offers.startsAt, now), gte(offers.expiresAt, now))
  );
  return ok({ merchant: await fullMerchant(m), offers: rows.map((r) => shapeOffer(r, areasById[r.mAreaId])) });
});

export const PATCH = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  if (id !== "me") throw new ApiError("Not found", 404);
  const session = require(await getSession(req), ["MERCHANT"]);
  const m = await getMerchantFor(session);
  if (!m) throw new ApiError("Merchant profile not found.", 404);
  const b = await readBody(req);
  const update = { updatedAt: new Date() };
  if (b.businessName != null) update.businessName = str(b.businessName, { min: 3, max: 90, label: "Business name" });
  if (b.description != null) update.description = str(b.description, { max: 600, label: "Description" });
  if (b.address != null) update.address = str(b.address, { min: 8, max: 220, label: "Address" });
  if (b.logoUrl !== undefined) update.logoUrl = b.logoUrl || null;
  if (b.coverUrl !== undefined) update.coverUrl = b.coverUrl || null;
  if (b.categoryId) update.categoryId = Number(b.categoryId);
  if (b.areaId !== undefined) update.areaId = b.areaId ? Number(b.areaId) : null;
  if (b.lat != null && b.lng != null && !isNaN(Number(b.lat)) && !isNaN(Number(b.lng))) {
    update.lat = Number(b.lat);
    update.lng = Number(b.lng);
  }
  const [row] = await db.update(merchants).set(update).where(eq(merchants.id, m.id)).returning();
  return ok({ merchant: row });
});