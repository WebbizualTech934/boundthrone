"use client";

import { useState } from "react";
import { Check, Crown, Pencil, Plus, Trash2, Upload, User, X } from "lucide-react";
import { SerializedPersona } from "@/lib/types";

interface PersonaManagerViewProps {
  personas: SerializedPersona[];
  onPersonasChange: (personas: SerializedPersona[]) => void;
}

export function PersonaManagerView({
  personas,
  onPersonasChange,
}: PersonaManagerViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isDefault, setIsDefault] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setEditingId(null);
    setName("");
    setTitle("");
    setBio("");
    setAvatarUrl(null);
    setIsDefault(false);
  }

  function startEdit(p: SerializedPersona) {
    setEditingId(p.id);
    setName(p.name);
    setTitle(p.title);
    setBio(p.bio);
    setAvatarUrl(p.avatarUrl);
    setIsDefault(p.isDefault);
  }

  async function handleAvatarUpload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (res.ok && data.url) setAvatarUrl(data.url);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const url = editingId ? `/api/personas/${editingId}` : "/api/personas";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          title: title.trim(),
          bio: bio.trim(),
          avatarUrl,
          isDefault,
        }),
      });
      if (res.ok) {
        const refreshed = await fetch("/api/personas").then((r) => r.json());
        onPersonasChange(refreshed.personas || personas);
        resetForm();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(id: string) {
    const res = await fetch(`/api/personas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      onPersonasChange(personas.map((p) => ({ ...p, isDefault: p.id === id })));
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/personas/${id}`, { method: "DELETE" });
    if (res.ok) {
      onPersonasChange(personas.filter((p) => p.id !== id));
      if (editingId === id) resetForm();
    }
  }

  return (
    <div className="h-full overflow-y-auto px-4 py-6 pb-24 sm:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-[#ece7df]">
          Persona Profiles
        </h1>
        <p className="mt-1 text-xs text-[#9a91a4]">
          Define the identities you step into across dark fantasy chronicles. Your active
          persona is dynamically injected into roleplay prompts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#c5a059]/20 bg-[#14111a] p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[#e6c989]">
              {editingId ? "Edit Persona" : "Create New Persona"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-[#9a91a4] hover:text-white"
                title="Cancel edit"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#c5a059]/30 bg-[#0b090f] text-[#c5a059]">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="Persona" className="h-full w-full object-cover" />
              ) : (
                <User className="h-6 w-6" />
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#1a1622] px-3 py-1.5 text-xs text-[#d2cad9] hover:border-[#c5a059]/40">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : "Upload Portrait"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAvatarUpload(f);
                }}
              />
            </label>
          </div>

          <div>
            <label className="text-xs text-[#9a91a4]">Name *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Kaelen of the Ash-Vow"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
            />
          </div>
          <div>
            <label className="text-xs text-[#9a91a4]">Title / Role</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Disgraced Knight / Envoy of House Vyr"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
            />
          </div>
          <div>
            <label className="text-xs text-[#9a91a4]">Bio &amp; Bearing</label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Background, appearance, scars, loyalties..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-sm text-[#ece7df] outline-none focus:border-[#c5a059]/45"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#c8c0d0]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="accent-[#c5a059]"
            />
            Set as default persona for new chats
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9e1b2a] py-2.5 text-xs font-medium text-[#ece7df] transition hover:bg-[#b82234] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? "Saving..." : editingId ? "Save Persona Changes" : "Create Persona"}
          </button>
        </form>

        <div className="space-y-3 lg:col-span-2">
          {personas.map((p) => (
            <div
              key={p.id}
              className={`rounded-2xl border p-4 transition ${
                p.isDefault
                  ? "border-[#c5a059]/45 bg-gradient-to-r from-[#1c1622] to-[#14111a]"
                  : "border-white/10 bg-[#14111a]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#c5a059]/30 bg-[#0d0b11] text-[#c5a059]">
                    {p.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.avatarUrl} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-semibold text-[#ece7df]">
                        {p.name}
                      </h3>
                      {p.isDefault && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#c5a059]/15 px-2 py-0.5 text-[10px] font-medium text-[#e6c989]">
                          <Crown className="h-3 w-3" /> Default
                        </span>
                      )}
                    </div>
                    {p.title && <p className="text-xs text-[#c5a059]/80">{p.title}</p>}
                    <p className="mt-1.5 text-xs leading-relaxed text-[#b7afbf]">
                      {p.bio || "No persona bio set."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!p.isDefault && (
                    <button
                      onClick={() => handleSetDefault(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#d2cad9] hover:border-[#c5a059]/40"
                    >
                      <Check className="h-3.5 w-3.5" /> Default
                    </button>
                  )}
                  <button
                    onClick={() => startEdit(p)}
                    className="rounded-lg p-1.5 text-[#9a91a4] hover:bg-white/10 hover:text-white"
                    title="Edit Persona"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="rounded-lg p-1.5 text-[#9a91a4] hover:bg-[#9e1b2a]/20 hover:text-[#e38b96]"
                    title="Delete Persona"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
