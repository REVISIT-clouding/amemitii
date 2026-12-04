"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useRouter, useParams } from "next/navigation";

/* ---------- dashboard configuration ---------- */
const NAV = [
  "Overview",
  "AI Makeover",
  "My Library",
  "Landing Page",
  "My Designs",
  "Leads",
  "Branding",
  "Subscription",
  "Settings",
];

const TABS = ["Design Projects", "Furniture", "Inspiration", "Colour Palettes", "Others"];
const TAGS = ["", "HOT", "NEW", "SALE"];
const BUCKET = "business-media";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

const H = "font-[family-name:var(--f-head)] font-normal";
const NOBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const INPUT =
  "w-full border border-[#d8d1c9] bg-white px-3 py-2.5 text-sm text-[#1a100a] focus:border-[#1a100a] focus:outline-none focus:ring-1 focus:ring-[#1a100a]";
const LABEL = "mb-1.5 mt-4 block text-xs uppercase tracking-[.1em] text-[#6b6159]";
const btn = (kind = "light", sm = false) =>
  `inline-flex cursor-pointer items-center justify-center border font-medium uppercase tracking-[.1em] transition ${
    sm ? "px-4 py-2.5 text-xs" : "px-[26px] py-3.5 text-sm"
  } ${
    kind === "dark"
      ? "border-[#1a100a] bg-[#1a100a] text-white hover:border-[#5a4636] hover:bg-[#5a4636]"
      : "border-[#1a100a] bg-white text-[#1a100a] hover:bg-[#1a100a] hover:text-white"
  }`;

const fmtSize = (bytes) =>
  bytes > 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const fmtDate = (value = new Date()) =>
  new Date(value).toLocaleDateString("en-GB", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function getPublicUrl(path) {
  if (!path) return "";
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl || "";
}

function mediaToItem(row) {
  return {
    id: row.id,
    name: row.name || "Untitled image",
    size: fmtSize(row.file_size || 0),
    date: fmtDate(row.created_at),
    tab: row.library_tab || "Others",
    src: getPublicUrl(row.storage_path),
    storagePath: row.storage_path,
    mimeType: row.mime_type,
  };
}

/* Uploads image files to storage and saves them to media_library.
   Returns { uploaded: [items], skipped: number }. Throws on a storage/db error. */
async function uploadImages(businessId, fileList, tab = "Others") {
  const files = [...(fileList || [])];
  const accepted = files.filter(
    (file) =>
      ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(file.type) &&
      file.size <= MAX_IMAGE_SIZE
  );
  const uploaded = [];
  for (const file of accepted) {
    const safeName = file.name
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-|-$/g, "");
    const path = `${businessId}/library/${crypto.randomUUID()}-${safeName || "image"}`;
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
    if (uploadError) throw uploadError;

    const { data, error: insertError } = await supabase
      .from("media_library")
      .insert({
        business_id: businessId,
        name: file.name.replace(/\.[^.]+$/, ""),
        storage_path: path,
        file_size: file.size,
        mime_type: file.type,
        library_tab: tab,
      })
      .select("*")
      .single();
    if (insertError) {
      await supabase.storage.from(BUCKET).remove([path]);
      throw insertError;
    }
    uploaded.push(mediaToItem(data));
  }
  return { uploaded, skipped: files.length - accepted.length };
}

function Thumb({ item, className = "" }) {
  return (
    <div
      className={`${H} relative grid place-items-center overflow-hidden bg-gradient-to-br from-[#7a5236] to-[#c9a37a] p-2 text-center text-base text-white ${className}`}
    >
      {item?.src ? (
        <img
          src={item.src}
          alt={item.name || "Library image"}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <span>{item?.name || "No image"}</span>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
    </div>
  );
}

function ImagePicker({ items, value, onChange, onUpload }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pick = async (fileList) => {
    const files = [...(fileList || [])];
    if (!files.length || !onUpload) return;
    setBusy(true);
    setMsg("");
    try {
      const { uploaded, skipped } = await onUpload(files);
      if (uploaded[0]) onChange(uploaded[0].id, uploaded[0]);
      if (skipped) setMsg("Some files were skipped. Use JPG, PNG, WEBP, GIF or AVIF under 10 MB.");
    } catch (error) {
      setMsg(error.message || "Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className={`flex gap-2 overflow-x-auto pb-1 ${NOBAR}`}>
        {onUpload && (
          <label
            className={`grid h-[72px] w-[72px] shrink-0 cursor-pointer place-items-center border border-dashed border-[#1a100a] bg-[#f0efec] text-center text-[11px] uppercase tracking-[.08em] hover:bg-[#e4e0d8] ${
              busy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                pick(e.target.files);
                e.target.value = "";
              }}
            />
            {busy ? "Uploading" : "+ Upload"}
          </label>
        )}
        <button
          type="button"
          onClick={() => onChange("", null)}
          aria-pressed={!value}
          className={`h-[72px] w-[72px] shrink-0 cursor-pointer border text-xs ${
            !value ? "border-[#1a100a] bg-[#1a100a] text-white" : "border-[#e4e0d8] bg-[#f0efec]"
          }`}
        >
          None
        </button>
        {items.map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => onChange(item.id, item)}
            aria-pressed={value === item.id}
            aria-label={item.name}
            className={`shrink-0 cursor-pointer border-2 p-0 ${
              value === item.id ? "border-[#1a100a]" : "border-transparent"
            }`}
          >
            <Thumb item={item} className="h-[68px] w-[68px] !p-0.5 !text-[9px]" />
          </button>
        ))}
      </div>
      {msg && <p role="status" className="mt-1.5 text-[13px] text-[#8a5a1a]">{msg}</p>}
    </div>
  );
}

/* ---------- library ---------- */
function Library({ businessId, items, setItems, query }) {
  const [tab, setTab] = useState("All Items");
  const [sort, setSort] = useState("new");
  const [drag, setDrag] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  const add = async (fileList) => {
    const files = [...(fileList || [])];
    if (!files.length) return;
    setBusy(true);
    setMsg("");
    try {
      const { uploaded, skipped } = await uploadImages(
        businessId,
        files,
        tab === "All Items" ? "Others" : tab
      );
      setItems((current) => [...uploaded, ...current]);
      const done = uploaded.length ? `${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded. ` : "";
      const skip = skipped ? "Some files were skipped. Use JPG, PNG, WEBP, GIF or AVIF under 10 MB." : "";
      setMsg((done + skip).trim());
    } catch (error) {
      setMsg(error.message || "Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.name}" from your library?`)) return;
    setMsg("");
    const { error } = await supabase
      .from("media_library")
      .delete()
      .eq("id", item.id)
      .eq("business_id", businessId);
    if (error) {
      setMsg(error.message);
      return;
    }
    if (item.storagePath) {
      const { error: storageError } = await supabase.storage.from(BUCKET).remove([item.storagePath]);
      if (storageError) {
        setMsg(`The library record was deleted, but its storage file could not be removed: ${storageError.message}`);
      }
    }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
  };

  const rename = async (item) => {
    const nextName = window.prompt("New image name", item.name);
    if (!nextName?.trim() || nextName.trim() === item.name) return;
    const { error } = await supabase
      .from("media_library")
      .update({ name: nextName.trim() })
      .eq("id", item.id)
      .eq("business_id", businessId);
    if (error) {
      setMsg(error.message);
      return;
    }
    setItems((current) =>
      current.map((entry) => (entry.id === item.id ? { ...entry, name: nextName.trim() } : entry))
    );
  };

  const shown = useMemo(() => {
    const result = items.filter(
      (item) =>
        (tab === "All Items" || item.tab === tab) &&
        (!query || item.name.toLowerCase().includes(query.toLowerCase()))
    );
    return sort === "old" ? [...result].reverse() : result;
  }, [items, query, sort, tab]);

  const totalBytes = items.reduce((sum, item) => {
    const value = Number(String(item.size).split(" ")[0]);
    return sum + (String(item.size).includes("MB") ? value * 1048576 : value * 1024);
  }, 0);

  return (
    <>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className={`${H} text-[clamp(30px,3.6vw,46px)] leading-[1.1]`}>My Library</h1>
          <p className="mt-1.5 text-[#6b6159]">
            Upload and organise the images shown on your landing page.
          </p>
        </div>
        <div className="flex items-center gap-5 border border-[#e4e0d8] bg-[#f0efec] px-5 py-3.5">
          <div className="min-w-[150px]">
            <div className="text-xs uppercase tracking-[.1em] text-[#6b6159]">Library images</div>
            <div className="mt-0.5 text-sm font-medium">
              {items.length} image{items.length === 1 ? "" : "s"}
            </div>
            <div className="mt-2 h-[3px] bg-[#e4e0d8]">
              <i
                className="block h-full bg-[#1a100a]"
                style={{ width: `${Math.min(100, (totalBytes / (10 * 1024 ** 3)) * 100)}%` }}
              />
            </div>
          </div>
          <span className="text-xs text-[#6b6159]">{fmtSize(totalBytes)} used</span>
        </div>
      </div>

      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDrag(false);
          add(event.dataTransfer.files);
        }}
        className={`mt-7 grid cursor-pointer place-items-center border border-dashed border-[#1a100a] px-5 py-12 text-center ${
          drag ? "bg-[#e4e0d8]" : "bg-[#f0efec] hover:bg-[#e9e7e3]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple
          disabled={busy}
          className="sr-only"
          onChange={(event) => {
            add(event.target.files);
            event.target.value = "";
          }}
        />
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
          <path d="M12 16V5M7 9l5-5 5 5M4 17v3h16v-3" />
        </svg>
        <b className={`${H} mt-3 block text-[22px]`}>
          {busy ? "Uploading images..." : "Drag and drop your files here"}
        </b>
        <span className="text-[#6b6159]">or click to upload</span>
        <span className="mt-2 text-xs text-[#6b6159]">
          JPG, PNG, WEBP, GIF or AVIF. Maximum 10 MB per image.
        </span>
      </label>
      <div role="status" className="mt-1.5 min-h-5 text-[13px] text-[#8a5a1a]">
        {msg}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className={`flex gap-5 overflow-x-auto whitespace-nowrap ${NOBAR}`}>
          {["All Items", ...TABS].map((entry) => (
            <button
              key={entry}
              onClick={() => setTab(entry)}
              aria-current={tab === entry}
              className="cursor-pointer px-0.5 py-1.5 text-[13px] font-medium uppercase tracking-[.12em] hover:underline hover:underline-offset-[6px] aria-[current=true]:underline aria-[current=true]:underline-offset-[6px]"
            >
              {entry} ({entry === "All Items" ? items.length : items.filter((item) => item.tab === entry).length})
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#6b6159]">
          Sort by
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="border border-[#1a100a] bg-white px-2 py-2 text-[13px] text-[#1a100a]"
          >
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
          </select>
        </label>
      </div>

      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
        {shown.map((item) => (
          <div key={item.id}>
            <Thumb item={item} className="aspect-[1/0.8]" />
            <div className="flex items-start justify-between gap-2 border border-t-0 border-[#e4e0d8] p-3">
              <div className="min-w-0">
                <span className="block truncate text-[14px]">{item.name}</span>
                <span className="mt-0.5 block text-[12px] text-[#6b6159]">
                  {item.size} · {item.date}
                </span>
              </div>
              <div className="flex shrink-0 gap-2 text-[12px] text-[#6b6159]">
                <button onClick={() => rename(item)} className="cursor-pointer hover:text-[#1a100a] hover:underline">
                  Rename
                </button>
                <button onClick={() => remove(item)} className="cursor-pointer hover:text-[#b3261e] hover:underline">
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {!shown.length && (
        <div className="py-10 text-center text-[#6b6159]">Nothing here yet. Upload an image to get started.</div>
      )}
    </>
  );
}

/* ---------- landing page editor ---------- */
function Editor({ items, setItems, business, setBusiness, onSave }) {
  const [draft, setDraft] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [section, setSection] = useState("Business details");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [productDraft, setProductDraft] = useState(null);
  const [productSaving, setProductSaving] = useState(false);

  useEffect(() => {
    setDraft({
      id: business.id,
      name: business.name || "",
      shortName: business.short_name || business.shortName || "",
      tagline: business.tagline || "",
      phone: business.phone || "",
      whatsapp: business.whatsapp || "",
      address: business.address || "",
      hours: business.opening_hours || business.hours || "",
      description: business.description || "",
      headline: business.headline || "",
      subheadline: business.subheadline || "",
      heroImageId: business.hero_image_id || "",
      isPublished: Boolean(business.is_published),
    });
    setCategories(business.categories || []);
    setProducts(business.products || []);
  }, [business]);

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  // Used by the hero and product pickers: uploads to the library and returns the new items.
  const uploadImage = async (files) => {
    const result = await uploadImages(business.id, files, "Others");
    setItems((current) => [...result.uploaded, ...current]);
    return result;
  };

  const saveDetails = async (event) => {
    event?.preventDefault();
    if (!draft) return;
    setSaving(true);
    setMessage("");
    try {
      const saved = await onSave(draft);
      setDraft((current) => ({ ...current, ...(saved || {}) }));
      setMessage("Your landing page details have been saved.");
    } catch (error) {
      setMessage(error.message || "Could not save your changes.");
    } finally {
      setSaving(false);
    }
  };

  const addCategory = async (event) => {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    const slug = slugify(name);
    if (!slug) {
      setMessage("Please enter a category name containing letters or numbers.");
      return;
    }
    if (categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      setMessage("That category already exists.");
      return;
    }
    const { data, error } = await supabase
      .from("business_categories")
      .insert({
        business_id: business.id,
        name,
        slug,
        display_order: categories.length,
        is_active: true,
      })
      .select("*")
      .single();
    if (error) {
      setMessage(error.message);
      return;
    }
    setCategories((current) => [...current, data]);
    setBusiness((current) => ({ ...current, categories: [...(current.categories || []), data] }));
    setCategoryName("");
    setMessage("Category added.");
  };

  const saveCategoryName = async (category) => {
    const name = editingCategoryName.trim();
    if (!name) return;
    const slug = slugify(name);
    const { data, error } = await supabase
      .from("business_categories")
      .update({ name, slug })
      .eq("id", category.id)
      .eq("business_id", business.id)
      .select("*")
      .single();
    if (error) {
      setMessage(error.message);
      return;
    }
    setCategories((current) => current.map((entry) => (entry.id === category.id ? data : entry)));
    setBusiness((current) => ({
      ...current,
      categories: (current.categories || []).map((entry) => (entry.id === category.id ? data : entry)),
      products: (current.products || []).map((product) =>
        product.category_id === category.id ? { ...product, category: name } : product
      ),
    }));
    setEditingCategoryId("");
    setEditingCategoryName("");
    setMessage("Category renamed.");
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Delete the "${category.name}" category? Products assigned to it may become uncategorised.`)) return;
    const { error } = await supabase
      .from("business_categories")
      .delete()
      .eq("id", category.id)
      .eq("business_id", business.id);
    if (error) {
      setMessage(error.message);
      return;
    }
    setCategories((current) => current.filter((entry) => entry.id !== category.id));
    setProducts((current) =>
      current.map((product) =>
        product.category_id === category.id ? { ...product, category_id: null, category: "" } : product
      )
    );
    setBusiness((current) => ({
      ...current,
      categories: (current.categories || []).filter((entry) => entry.id !== category.id),
      products: (current.products || []).map((product) =>
        product.category_id === category.id ? { ...product, category_id: null, category: "" } : product
      ),
    }));
    setMessage("Category deleted.");
  };

  const openNewProduct = () => {
    setProductDraft({
      id: "",
      name: "",
      category_id: "",
      description: "",
      price: "",
      compare_at_price: "",
      currency: "NGN",
      image_path: "",
      is_published: false,
      is_featured: false,
      tag: "",
    });
  };

  const openEditProduct = (product) => {
    setProductDraft({
      ...product,
      price: product.price ?? "",
      compare_at_price: product.compare_at_price ?? "",
      category_id: product.category_id || "",
      tag: product.tag || "",
    });
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    if (!productDraft?.name.trim()) {
      setMessage("Enter a product name.");
      return;
    }
    setProductSaving(true);
    setMessage("");
    try {
      const payload = {
        business_id: business.id,
        name: productDraft.name.trim(),
        slug: slugify(productDraft.name),
        category_id: productDraft.category_id || null,
        description: productDraft.description || "",
        price: productDraft.price === "" ? null : Number(productDraft.price),
        compare_at_price: productDraft.compare_at_price === "" ? null : Number(productDraft.compare_at_price),
        currency: productDraft.currency || "NGN",
        image_path: productDraft.image_path || null,
        is_published: Boolean(productDraft.is_published),
        is_featured: Boolean(productDraft.is_featured),
        tag: productDraft.tag || null, // needs a "tag" text column on products
        display_order: productDraft.display_order ?? products.length,
      };
      if (payload.price !== null && (!Number.isFinite(payload.price) || payload.price < 0)) {
        throw new Error("Enter a valid product price.");
      }
      if (payload.compare_at_price !== null && (!Number.isFinite(payload.compare_at_price) || payload.compare_at_price < 0)) {
        throw new Error("Enter a valid comparison price.");
      }

      let saved;
      if (productDraft.id) {
        const { data, error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", productDraft.id)
          .eq("business_id", business.id)
          .select("*")
          .single();
        if (error) throw error;
        saved = data;
        setProducts((current) => current.map((entry) => (entry.id === saved.id ? saved : entry)));
      } else {
        const { data, error } = await supabase.from("products").insert(payload).select("*").single();
        if (error) throw error;
        saved = data;
        setProducts((current) => [...current, saved]);
      }
      setBusiness((current) => ({
        ...current,
        products: productDraft.id
          ? (current.products || []).map((entry) => (entry.id === saved.id ? saved : entry))
          : [...(current.products || []), saved],
      }));
      setProductDraft(null);
      setMessage("Product saved.");
    } catch (error) {
      setMessage(error.message || "Could not save product.");
    } finally {
      setProductSaving(false);
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id)
      .eq("business_id", business.id);
    if (error) {
      setMessage(error.message);
      return;
    }
    setProducts((current) => current.filter((entry) => entry.id !== product.id));
    setBusiness((current) => ({
      ...current,
      products: (current.products || []).filter((entry) => entry.id !== product.id),
    }));
    setMessage("Product deleted.");
  };

  if (!draft) return <div className="mt-8 text-sm text-[#6b6159]">Preparing your landing page editor...</div>;

  const sections = ["Business details", "Categories", "Products", "Page content"];

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={`${H} text-[clamp(30px,3.6vw,46px)] leading-[1.1]`}>Landing Page</h1>
          <p className="mt-1.5 text-[#6b6159]">
            Manage the information, categories and products visitors see on your business page.
          </p>
        </div>
        <span
          className={`border px-3 py-2 text-xs uppercase tracking-[.1em] ${
            draft.isPublished
              ? "border-[#66836a] bg-[#edf4ed] text-[#345c39]"
              : "border-[#d8d1c9] bg-[#f0efec] text-[#6b6159]"
          }`}
        >
          {draft.isPublished ? "Published" : "Unpublished"}
        </span>
      </div>

      <div className={`mt-7 flex gap-5 overflow-x-auto border-b border-[#e4e0d8] ${NOBAR}`}>
        {sections.map((entry) => (
          <button
            key={entry}
            onClick={() => {
              setSection(entry);
              setProductDraft(null);
            }}
            aria-current={section === entry}
            className="shrink-0 border-b-2 border-transparent px-1 py-3 text-xs font-medium uppercase tracking-[.1em] text-[#6b6159] aria-[current=true]:border-[#1a100a] aria-[current=true]:text-[#1a100a]"
          >
            {entry}
          </button>
        ))}
      </div>

      {message && (
        <div role="status" className="mt-4 border border-[#e4e0d8] bg-[#f7f5f2] px-4 py-3 text-sm">
          {message}
        </div>
      )}

      {section === "Business details" && (
        <form onSubmit={saveDetails} className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="border border-[#e4e0d8] p-5 sm:p-7">
            <h2 className={`${H} text-2xl`}>Business information</h2>
            <p className="mt-1 text-sm text-[#6b6159]">Keep your contact information accurate so customers can reach you.</p>
            <Field label="Business name"><input className={INPUT} value={draft.name} onChange={(e) => update("name", e.target.value)} required /></Field>
            <Field label="Short name / brand name"><input className={INPUT} value={draft.shortName} onChange={(e) => update("shortName", e.target.value)} placeholder="Your display name" /></Field>
            <Field label="Tagline"><input className={INPUT} value={draft.tagline} onChange={(e) => update("tagline", e.target.value)} placeholder="A short line about your business" /></Field>
            <div className="grid gap-0 sm:grid-cols-2 sm:gap-4">
              <Field label="Phone number"><input className={INPUT} value={draft.phone} onChange={(e) => update("phone", e.target.value)} /></Field>
              <Field label="WhatsApp number"><input className={INPUT} value={draft.whatsapp} onChange={(e) => update("whatsapp", e.target.value)} /></Field>
            </div>
            <Field label="Business address"><textarea className={`${INPUT} min-h-24 resize-y`} value={draft.address} onChange={(e) => update("address", e.target.value)} /></Field>
            <Field label="Opening hours"><textarea className={`${INPUT} min-h-20 resize-y`} value={draft.hours} onChange={(e) => update("hours", e.target.value)} placeholder="e.g. Monday to Saturday, 9am–6pm" /></Field>
            <Field label="Business description"><textarea className={`${INPUT} min-h-28 resize-y`} value={draft.description} onChange={(e) => update("description", e.target.value)} /></Field>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button className={btn("dark")} type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
              <span className="text-xs text-[#6b6159]">Changes are saved to your business profile.</span>
            </div>
          </div>
          <div className="border border-[#e4e0d8] p-5">
            <h2 className={`${H} text-2xl`}>Hero image</h2>
            <p className="mt-1 text-sm text-[#6b6159]">Upload a new image or pick one from your library, then save.</p>
            <div className="mt-5">
              <ImagePicker items={items} value={draft.heroImageId} onChange={(value) => update("heroImageId", value)} onUpload={uploadImage} />
            </div>
            {draft.heroImageId && (
              <Thumb item={items.find((item) => item.id === draft.heroImageId)} className="mt-4 aspect-[4/3] w-full" />
            )}
            <button type="button" onClick={saveDetails} disabled={saving} className={`${btn("light", true)} mt-5`}>Save hero image</button>
          </div>
        </form>
      )}

      {section === "Categories" && (
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="border border-[#e4e0d8]">
            <div className="border-b border-[#e4e0d8] p-5">
              <h2 className={`${H} text-2xl`}>Your categories</h2>
              <p className="mt-1 text-sm text-[#6b6159]">Categories are stored against this business and can be assigned to products.</p>
            </div>
            {categories.length ? (
              <div className="divide-y divide-[#e4e0d8]">
                {categories.map((category) => (
                  <div key={category.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    {editingCategoryId === category.id ? (
                      <input
                        autoFocus
                        className={`${INPUT} max-w-sm`}
                        value={editingCategoryName}
                        onChange={(e) => setEditingCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveCategoryName(category);
                          if (e.key === "Escape") setEditingCategoryId("");
                        }}
                      />
                    ) : (
                      <div>
                        <b className="block text-sm font-medium">{category.name}</b>
                        <span className="text-xs text-[#8a8179]">{category.slug}</span>
                      </div>
                    )}
                    <div className="flex gap-3 text-xs">
                      {editingCategoryId === category.id ? (
                        <>
                          <button onClick={() => saveCategoryName(category)} className="underline">Save</button>
                          <button onClick={() => setEditingCategoryId("")} className="text-[#6b6159]">Cancel</button>
                        </>
                      ) : (
                        <button
                          onClick={() => {
                            setEditingCategoryId(category.id);
                            setEditingCategoryName(category.name);
                          }}
                          className="underline"
                        >
                          Rename
                        </button>
                      )}
                      <button onClick={() => deleteCategory(category)} className="text-[#a33b32] underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-[#6b6159]">No categories yet. Add your first category.</div>
            )}
          </div>
          <form onSubmit={addCategory} className="h-fit border border-[#e4e0d8] p-5">
            <h2 className={`${H} text-2xl`}>Add a category</h2>
            <Field label="Category name">
              <input className={INPUT} value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="e.g. Sofas" required />
            </Field>
            <button type="submit" className={`${btn("dark")} mt-5 w-full`}>Add category</button>
          </form>
        </div>
      )}

      {section === "Products" && (
        <div className="mt-5">
          {!productDraft ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className={`${H} text-2xl`}>Products</h2>
                  <p className="mt-1 text-sm text-[#6b6159]">Add and manage the furniture displayed on your landing page.</p>
                </div>
                <button onClick={openNewProduct} className={btn("dark", true)}>Add product</button>
              </div>
              <div className="mt-5 divide-y divide-[#e4e0d8] border border-[#e4e0d8]">
                {products.length ? (
                  products.map((product) => {
                    const image = items.find(
                      (item) => item.id === product.image_path || item.storagePath === product.image_path
                    );
                    const category = categories.find((entry) => entry.id === product.category_id);
                    return (
                      <div key={product.id} className="flex flex-wrap items-center gap-4 p-4">
                        {image ? (
                          <Thumb item={image} className="h-20 w-24 shrink-0" />
                        ) : (
                          <div className="grid h-20 w-24 shrink-0 place-items-center bg-[#f0efec] text-xs text-[#8a8179]">No image</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <b className="block truncate text-sm">{product.name}</b>
                          <span className="text-xs text-[#6b6159]">
                            {category?.name || "Uncategorised"} ·{" "}
                            {product.price == null
                              ? "Price not set"
                              : `${product.currency || "NGN"} ${Number(product.price).toLocaleString()}`}
                          </span>
                          <span className="mt-1 block text-[11px] uppercase tracking-[.1em] text-[#8a8179]">
                            {product.is_published ? "Published" : "Draft"}
                            {product.is_featured ? " · Featured" : ""}
                          </span>
                        </div>
                        <div className="flex gap-3 text-xs">
                          <button onClick={() => openEditProduct(product)} className="underline">Edit</button>
                          <button onClick={() => deleteProduct(product)} className="text-[#a33b32] underline">Delete</button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-10 text-center text-sm text-[#6b6159]">No products yet. Add your first product.</div>
                )}
              </div>
            </>
          ) : (
            <form onSubmit={saveProduct} className="max-w-3xl border border-[#e4e0d8] p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className={`${H} text-2xl`}>{productDraft.id ? "Edit product" : "New product"}</h2>
                <button type="button" onClick={() => setProductDraft(null)} className="text-xs underline">Back to products</button>
              </div>
              <Field label="Product name">
                <input className={INPUT} value={productDraft.name} onChange={(e) => setProductDraft((c) => ({ ...c, name: e.target.value }))} required />
              </Field>
              <Field label="Category">
                <select className={INPUT} value={productDraft.category_id} onChange={(e) => setProductDraft((c) => ({ ...c, category_id: e.target.value }))}>
                  <option value="">Uncategorised</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Label">
                <select className={INPUT} value={productDraft.tag || ""} onChange={(e) => setProductDraft((c) => ({ ...c, tag: e.target.value }))}>
                  {TAGS.map((t) => (
                    <option key={t} value={t}>{t || "None"}</option>
                  ))}
                </select>
              </Field>
              <Field label="Description">
                <textarea className={`${INPUT} min-h-28 resize-y`} value={productDraft.description || ""} onChange={(e) => setProductDraft((c) => ({ ...c, description: e.target.value }))} />
              </Field>
              <div className="grid gap-0 sm:grid-cols-2 sm:gap-4">
                <Field label="Price">
                  <input type="number" min="0" step="0.01" className={INPUT} value={productDraft.price} onChange={(e) => setProductDraft((c) => ({ ...c, price: e.target.value }))} />
                </Field>
                <Field label="Compare-at price">
                  <input type="number" min="0" step="0.01" className={INPUT} value={productDraft.compare_at_price} onChange={(e) => setProductDraft((c) => ({ ...c, compare_at_price: e.target.value }))} />
                </Field>
              </div>
              <Field label="Currency">
                <select className={INPUT} value={productDraft.currency || "NGN"} onChange={(e) => setProductDraft((c) => ({ ...c, currency: e.target.value }))}>
                  <option value="NGN">NGN</option>
                  <option value="USD">USD</option>
                </select>
              </Field>
              <Field label="Product image">
                <ImagePicker
                  items={items}
                  value={items.find((item) => item.storagePath === productDraft.image_path)?.id || ""}
                  onUpload={uploadImage}
                  onChange={(value, picked) => {
                    const selected = picked || items.find((item) => item.id === value);
                    setProductDraft((c) => ({ ...c, image_path: selected?.storagePath || "" }));
                  }}
                />
              </Field>
              <div className="mt-5 flex flex-wrap gap-5 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(productDraft.is_published)} onChange={(e) => setProductDraft((c) => ({ ...c, is_published: e.target.checked }))} /> Publish product
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(productDraft.is_featured)} onChange={(e) => setProductDraft((c) => ({ ...c, is_featured: e.target.checked }))} /> Feature product
                </label>
              </div>
              <div className="mt-7 flex gap-3">
                <button type="submit" disabled={productSaving} className={btn("dark")}>{productSaving ? "Saving..." : "Save product"}</button>
                <button type="button" onClick={() => setProductDraft(null)} className={btn("light")}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}

      {section === "Page content" && (
        <form onSubmit={saveDetails} className="mt-5 max-w-3xl border border-[#e4e0d8] p-5 sm:p-7">
          <h2 className={`${H} text-2xl`}>Landing page content</h2>
          <p className="mt-1 text-sm text-[#6b6159]">Set the main message visitors see when they open your business page.</p>
          <Field label="Main headline">
            <input className={INPUT} value={draft.headline} onChange={(e) => update("headline", e.target.value)} placeholder="Furniture made for the way you live" />
          </Field>
          <Field label="Subheadline">
            <textarea className={`${INPUT} min-h-24 resize-y`} value={draft.subheadline} onChange={(e) => update("subheadline", e.target.value)} placeholder="A short introduction to your collection and services." />
          </Field>
          <div className="mt-6 flex items-center gap-3">
            <input id="publish-page" type="checkbox" checked={draft.isPublished} onChange={(e) => update("isPublished", e.target.checked)} />
            <label htmlFor="publish-page" className="text-sm">Make my business page publicly visible</label>
          </div>
          <p className="mt-2 text-xs text-[#8a8179]">
            Publishing makes the page available at your business URL. Make sure your details and products are ready first.
          </p>
          <button type="submit" disabled={saving} className={`${btn("dark")} mt-6`}>{saving ? "Saving..." : "Save page content"}</button>
        </form>
      )}
    </div>
  );
}

/* ---------- dashboard ---------- */
export default function BusinessesDashboard() {
  const router = useRouter();
  const params = useParams();
  const businessSlug = typeof params.slug === "string" ? params.slug : "";

  const [active, setActive] = useState("My Library");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let redirecting = false;

    async function loadBusiness() {
      setLoading(true);
      setError("");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!user || authError) {
          redirecting = true;
          const next = window.location.pathname;
          router.replace(`/login?next=${encodeURIComponent(next)}`);
          return;
        }

        const { data: memberships, error: membershipError } = await supabase
          .from("business_members")
          .select(
            `
            role,
            businesses (
              id,
              name,
              short_name,
              tagline,
              slug,
              phone,
              whatsapp,
              address,
              description,
              logo_path,
              hero_image_id,
              status,
              opening_hours
            )
          `
          )
          .eq("user_id", user.id);

        if (membershipError) throw membershipError;

        const membership = (memberships || []).find((entry) => entry.businesses?.slug === businessSlug);
        if (!membership) {
          throw new Error("This business does not belong to your account.");
        }

        const currentBusiness = membership.businesses;

        const [
          { data: categories, error: categoryError },
          { data: products, error: productError },
          { data: media, error: mediaError },
          { data: page, error: pageError },
        ] = await Promise.all([
          supabase.from("business_categories").select("*").eq("business_id", currentBusiness.id).order("display_order"),
          supabase.from("products").select("*").eq("business_id", currentBusiness.id).order("display_order"),
          supabase.from("media_library").select("*").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }),
          supabase.from("business_pages").select("*").eq("business_id", currentBusiness.id).maybeSingle(),
        ]);

        if (categoryError) throw categoryError;
        if (productError) throw productError;
        if (mediaError) throw mediaError;
        if (pageError) throw pageError;

        if (cancelled) return;

        // business_pages has its own `id`. Keep it out of the spread so it
        // cannot overwrite the real business id.
        const { id: pageId, ...pageFields } = page || {};

        setBusiness({
          ...currentBusiness,
          ...pageFields,
          page_id: pageId ?? null,
          role: membership.role,
          categories: categories || [],
          products: products || [],
        });

        setItems((media || []).map(mediaToItem));
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load dashboard.");
        }
      } finally {
        if (!cancelled && !redirecting) {
          setLoading(false);
        }
      }
    }

    loadBusiness();

    return () => {
      cancelled = true;
    };
  }, [router, businessSlug]);

  const onSave = async (data) => {
    const businessPayload = {
      name: data.name.trim(),
      short_name: data.shortName.trim() || null,
      tagline: data.tagline.trim() || null,
      phone: data.phone.trim() || null,
      whatsapp: data.whatsapp.trim() || null,
      address: data.address.trim() || null,
      description: data.description.trim() || null,
      opening_hours: data.hours.trim() || null,
      hero_image_id: data.heroImageId || null,
    };

    const { error: businessError } = await supabase
      .from("businesses")
      .update(businessPayload)
      .eq("id", data.id);
    if (businessError) throw businessError;

    const pagePayload = {
      business_id: data.id,
      headline: data.headline.trim() || null,
      subheadline: data.subheadline.trim() || null,
      is_published: Boolean(data.isPublished),
    };
    const { data: savedPage, error: pageError } = await supabase
      .from("business_pages")
      .upsert(pagePayload, { onConflict: "business_id" })
      .select("*")
      .single();
    if (pageError) throw pageError;

    // Same rule as on load: never let the page row's id replace the business id.
    const { id: savedPageId, ...savedPageFields } = savedPage;

    const saved = {
      ...business,
      ...businessPayload,
      ...savedPageFields,
      page_id: savedPageId,
      id: data.id,
    };
    setBusiness((current) => ({ ...current, ...saved }));

    return {
      ...data,
      shortName: businessPayload.short_name || "",
      hours: businessPayload.opening_hours || "",
      heroImageId: data.heroImageId || "",
      isPublished: Boolean(savedPage.is_published),
    };
  };

  if (loading) return <div className="p-8 text-sm text-[#6b6159]">Loading your business...</div>;
  if (error) return <div className="p-8"><p className="text-sm text-red-600">{error}</p></div>;
  if (!business) return <div className="p-8">No business found.</div>;

  return (
    <div className="flex min-h-screen bg-white text-[15px] leading-[1.55] text-[#1a100a] [font-family:var(--f-body),system-ui,sans-serif] [&_a]:no-underline">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[240px] flex-col bg-[#0d0606] text-white transition-transform min-[900px]:static min-[900px]:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="px-6 pb-6 pt-7">
          <b className="block font-[family-name:var(--f-logo)] text-[28px] font-medium leading-none tracking-[.16em]">AMENITII</b>
          <small className="mt-[5px] block text-[10px] tracking-[.3em] text-[#c9beb6]">VISUALIZE. INSPIRE. SELL.</small>
        </div>
        <nav className="flex flex-1 flex-col overflow-y-auto">
          {NAV.map((entry) => (
            <button
              key={entry}
              onClick={() => {
                setActive(entry);
                setOpen(false);
              }}
              aria-current={active === entry}
              className="cursor-pointer border-l-2 border-transparent px-6 py-3 text-left text-[13px] font-medium uppercase tracking-[.12em] text-[#c9beb6] hover:text-white aria-[current=true]:border-white aria-[current=true]:bg-[#1a100a] aria-[current=true]:text-white"
            >
              {entry}
            </button>
          ))}
        </nav>
        <div className="m-4 border border-[#4a403c] p-4 text-center">
          <b className={`${H} block text-lg`}>Upgrade to Pro</b>
          <p className="mb-3 mt-1 text-[13px] text-[#c9beb6]">Get more credits, more features.</p>
          <button className="w-full cursor-pointer border border-white bg-white px-4 py-2.5 text-xs font-medium uppercase tracking-[.1em] text-[#1a100a] hover:bg-[#f0efec]">View plans</button>
        </div>
        <div className="border-t border-[#4a403c] px-6 py-4 text-[13px]">
          <b className="block">{business.short_name || business.name}</b>
          <span className="text-[#c9beb6]">Business Account · {business.role}</span>
        </div>
      </aside>

      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-[rgba(13,6,6,.6)] min-[900px]:hidden" />}

      <main className="min-w-0 flex-1 px-[clamp(16px,3vw,44px)] pb-12 pt-5">
        <div className="flex items-center gap-4">
          <button aria-label="Open menu" onClick={() => setOpen(true)} className="cursor-pointer border border-[#1a100a] px-3 py-2 text-lg leading-none min-[900px]:hidden">☰</button>
          {active === "My Library" && (
            <form role="search" onSubmit={(event) => event.preventDefault()} className="flex h-10 flex-1 border border-[#1a100a] bg-white min-[900px]:max-w-[420px]">
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your library..." aria-label="Search your library" className="min-w-0 flex-1 bg-transparent px-3 text-[13px] focus:outline-none" />
              <span className="grid place-items-center px-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              </span>
            </form>
          )}
          <div className="ml-auto text-right text-[13px]">
            <b className="block">{business.short_name || business.name}</b>
            <span className="text-[#6b6159]">{business.slug ? `/${business.slug}` : "Business dashboard"}</span>
          </div>
        </div>

        {active === "My Library" && <Library businessId={business.id} items={items} setItems={setItems} query={query} />}
        {active === "Landing Page" && <Editor items={items} setItems={setItems} business={business} setBusiness={setBusiness} onSave={onSave} />}
        {active !== "My Library" && active !== "Landing Page" && (
          <div className="mt-8">
            <h1 className={`${H} text-[clamp(30px,3.6vw,46px)] leading-[1.1]`}>{active}</h1>
            <p className="mt-1.5 text-[#6b6159]">This page is coming soon.</p>
          </div>
        )}
      </main>
    </div>
  );
}