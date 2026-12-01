"use client";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Send, Upload } from "lucide-react";
import { api, useFetch } from "@/lib/client";
import { useApp } from "@/components/store";
import { Field } from "@/components/ui";
import { OfferCard } from "@/components/offer";
import { discountLabel } from "@/lib/constants";

const SAMPLE_IMAGES = [
  "https://images.pexels.com/photos/17223838/pexels-photo-17223838.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  "https://images.pexels.com/photos/19579088/pexels-photo-19579088.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  "https://images.pexels.com/photos/8886948/pexels-photo-8886948.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  "https://images.pexels.com/photos/7755473/pexels-photo-7755473.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  "https://images.pexels.com/photos/40371849/pexels-photo-40371849.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
  "https://images.pexels.com/photos/6394574/pexels-photo-6394574.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
];

const dstr = (d) => new Date(d).toISOString().slice(0, 10);

export function ImageUpload({ value, onChange, label = "Offer image" }) {
  const { toast } = useApp();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const j = await api("/uploads", { method: "POST", formData: fd });
      onChange(j.url);
      toast("Image uploaded.");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Field label={label}>
      <div className="flex gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} className="relative flex h-20 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line bg-paper transition hover:border-primary/50">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={20} className="text-muted" />
          )}
          {busy && <span className="absolute inset-0 flex items-center justify-center bg-surface/70"><Loader2 size={16} className="animate-spin text-primary" /></span>}
        </button>
        <div className="flex-1 space-y-2">
          <input className="input h-10 text-[12px]" placeholder="Paste image URL or upload →" value={value || ""} onChange={(e) => onChange(e.target.value)} />
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-outline btn-sm h-8 text-[11.5px]" disabled={busy}>
            <Upload size={12} /> Upload JPG/PNG (≤3MB)
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </div>
    </Field>
  );
}

export default function OfferForm({ merchant, initial, onSaved }) {
  const { toast } = useApp();
  const cats = useFetch("/categories");
  const [f, setF] = useState(() => ({
    title: initial?.title || "",
    description: initial?.description || "",
    categoryId: initial?.categoryId || merchant?.categoryId || "",
    discountType: initial?.discountType || "PERCENT",
    discountValue: initial?.discountValue || 20,
    imageUrl: initial?.imageUrl || "",
    terms: initial?.terms || "Present your Claim ID at the billing counter.\nCannot be combined with other offers.\nValid on all days unless mentioned.",
    startsAt: dstr(initial?.startsAt || Date.now()),
    expiresAt: dstr(initial?.expiresAt || Date.now() + 14 * 86400000),
    maxClaims: initial?.maxClaims ?? 100,
    maxPerPhone: initial?.maxPerPhone ?? 1,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const preview = {
    id: "preview",
    title: f.title || "Your offer title appears here",
    imageUrl: f.imageUrl || SAMPLE_IMAGES[0],
    discountType: f.discountType,
    discountValue: Number(f.discountValue) || 0,
    expiresAt: f.expiresAt || new Date(Date.now() + 14 * 86400000).toISOString(),
    claimCount: initial?.claimCount || 0,
    merchant: { businessName: merchant?.businessName || "Your Business", verified: merchant?.verified, areaName: merchant?.areaName },
    category: (cats.data?.categories || []).find((c) => c.id === Number(f.categoryId)) || { name: "Category", icon: "Tag" },
    city: { name: merchant?.cityName || "Kolhapur" },
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = { ...f, categoryId: Number(f.categoryId), discountValue: Number(f.discountValue), maxClaims: Number(f.maxClaims), maxPerPhone: Number(f.maxPerPhone) };
      const j = initial
        ? await api(`/offers/${initial.id}`, { method: "PATCH", body })
        : await api("/offers", { method: "POST", body });
      toast(initial ? "Offer updated and sent for review." : "Offer submitted for admin review 🎉");
      onSaved?.(j.offer);
    } catch (e2) {
      setError(e2.message);
      toast(e2.message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="card space-y-4 p-5">
        <Field label="Offer title">
          <input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Monsoon special — 30% off all thalis" maxLength={120} required />
        </Field>
        <Field label="Description">
          <textarea className="input" rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="What does the customer get? Any highlights?" maxLength={2000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Category">
            <select className="input" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)} required>
              <option value="">Select…</option>
              {(cats.data?.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Discount type">
            <select className="input" value={f.discountType} onChange={(e) => set("discountType", e.target.value)}>
              <option value="PERCENT">Percentage off</option>
              <option value="FLAT">Flat ₹ off</option>
              <option value="BOGO">Buy 1 Get 1</option>
              <option value="COMBO">Combo / package</option>
            </select>
          </Field>
          {(f.discountType === "PERCENT" || f.discountType === "FLAT") && (
            <Field label={f.discountType === "PERCENT" ? "Percent (1–95)" : "Amount (₹)"}>
              <input className="input" type="number" min={1} max={f.discountType === "PERCENT" ? 95 : 100000} value={f.discountValue} onChange={(e) => set("discountValue", e.target.value)} required />
            </Field>
          )}
        </div>

        <ImageUpload value={f.imageUrl} onChange={(v) => set("imageUrl", v)} />
        <div>
          <p className="label">Or pick a stock photo</p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {SAMPLE_IMAGES.map((u) => (
              <button type="button" key={u} onClick={() => set("imageUrl", u)} className={`h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition ${f.imageUrl === u ? "border-primary" : "border-transparent opacity-80 hover:opacity-100"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date"><input className="input" type="date" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} required /></Field>
          <Field label="Expiry date"><input className="input" type="date" value={f.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} required /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Maximum claims" hint="0 = unlimited">
            <input className="input" type="number" min={0} max={100000} value={f.maxClaims} onChange={(e) => set("maxClaims", e.target.value)} />
          </Field>
          <Field label="Max claims per phone" hint="Usually 1">
            <input className="input" type="number" min={1} max={10} value={f.maxPerPhone} onChange={(e) => set("maxPerPhone", e.target.value)} />
          </Field>
        </div>
        <Field label="Terms & conditions" hint="One per line">
          <textarea className="input" rows={4} value={f.terms} onChange={(e) => set("terms", e.target.value)} maxLength={2000} />
        </Field>

        {initial && ["APPROVED", "PAUSED"].includes(initial.status) && (
          <p className="rounded-xl bg-blue-50 px-3.5 py-2.5 text-[12px] font-bold text-blue-700">
            Heads-up: saving changes sends this live offer back for admin review.
          </p>
        )}
        {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          {initial ? "Save & resubmit for review" : "Submit for review"}
        </button>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="label">Live preview</p>
        <div className="pointer-events-none max-w-[280px]">
          <OfferCard offer={preview} />
        </div>
        <div className="card mt-4 p-4 text-[12px] leading-relaxed text-muted">
          <p className="font-extrabold text-ink">What happens next?</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 font-semibold">
            <li>Your offer enters <span className="text-blue-600">Pending review</span>.</li>
            <li>Our team approves it (usually same day).</li>
            <li>It goes live to customers in {merchant?.cityName || "your city"} as <span className="font-mono text-[11px]">{discountLabel(preview)}</span>.</li>
          </ol>
        </div>
      </div>
    </form>
  );
}
