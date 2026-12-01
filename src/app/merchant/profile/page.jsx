"use client";
import { useEffect, useState } from "react";
import { Save, Loader2, BadgeCheck } from "lucide-react";
import { api, useFetch, useAuth } from "@/lib/client";
import { useApp } from "@/components/store";
import { DashHead, Busy } from "@/components/dash";
import { Field, StatusPill } from "@/components/ui";
import { MapPicker } from "@/components/map";
import { ImageUpload } from "@/components/offer-form";

export default function MerchantProfile() {
  const { toast } = useApp();
  const { refresh, clearAuthCache } = useAuth();
  const { data, loading } = useFetch("/merchants/me");
  const cats = useFetch("/categories");
  const m = data?.merchant;
  const areas = useFetch(m ? `/areas?cityId=${m.cityId}` : null, [m?.cityId]);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (m && !f) {
      setF({
        businessName: m.businessName, description: m.description || "", address: m.address,
        categoryId: m.categoryId, areaId: m.areaId || "", logoUrl: m.logoUrl || "", coverUrl: m.coverUrl || "",
        lat: m.lat, lng: m.lng,
      });
    }
  }, [m, f]);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/merchants/me", { method: "PATCH", body: { ...f, categoryId: Number(f.categoryId), areaId: f.areaId || null } });
      clearAuthCache();
      await refresh();
      toast("Business profile updated.");
    } catch (e2) {
      toast(e2.message, "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !f) return <Busy label="Loading business profile…" />;

  return (
    <div>
      <DashHead title="Business Profile" sub="This is what customers see on your business page">
        <StatusPill status={m.status} kind="merchant" />
        {m.verified && <span className="pill border-primary/20 bg-primary-soft text-primary"><BadgeCheck size={11} /> Verified</span>}
      </DashHead>

      <form onSubmit={save} className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-4 p-5">
          <Field label="Business name"><input className="input" value={f.businessName} onChange={(e) => set("businessName", e.target.value)} required /></Field>
          <Field label="Description"><textarea className="input" rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={600} /></Field>
          <Field label="Address"><input className="input" value={f.address} onChange={(e) => set("address", e.target.value)} required /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Category">
              <select className="input" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                {(cats.data?.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={`Area (${m.cityName})`}>
              <select className="input" value={f.areaId} onChange={(e) => set("areaId", e.target.value)}>
                <option value="">Select area…</option>
                {(areas.data?.areas || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </div>
          <ImageUpload label="Logo (optional)" value={f.logoUrl} onChange={(v) => set("logoUrl", v)} />
          <ImageUpload label="Cover image" value={f.coverUrl} onChange={(v) => set("coverUrl", v)} />
        </div>
        <div className="space-y-4">
          <div className="card p-5">
            <p className="label">Map location — tap to place your pin</p>
            <MapPicker value={{ lat: f.lat, lng: f.lng }} onChange={(v) => { set("lat", v.lat); set("lng", v.lng); }} center={{ lat: m.lat, lng: m.lng }} className="h-72" />
            <p className="mt-2 text-[11.5px] font-semibold text-muted">Pin: {Number(f.lat).toFixed(5)}, {Number(f.lng).toFixed(5)} · customers use this for Navigate.</p>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save profile
          </button>
        </div>
      </form>
    </div>
  );
}
