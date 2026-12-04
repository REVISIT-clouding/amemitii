import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const maxDuration = 60;

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const BUCKET = "business-media";
const MAX_BYTES = 8 * 1024 * 1024;
const OK_ROOM = ["image/jpeg", "image/png", "image/webp"];
const OK_PRODUCT = ["image/jpeg", "image/png", "image/webp"];

// Simple per-IP limit (per server instance only). Use Redis/Upstash for production.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 4) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

const fail = (error, status) => NextResponse.json({ error }, { status });

export async function POST(req) {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return fail("Room preview is not set up yet.", 503);

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (limited(ip)) return fail("Too many tries. Please wait a minute and try again.", 429);

    const form = await req.formData();
    const room = form.get("room");
    const bizSlug = String(form.get("business") || "");
    const prodSlug = String(form.get("product") || "");

    if (!(room instanceof Blob) || !bizSlug || !prodSlug) return fail("Missing photo or product.", 400);
    if (room.size > MAX_BYTES) return fail("That photo is too large.", 413);
    if (!OK_ROOM.includes(room.type)) return fail("Use a JPG, PNG or WEBP photo.", 400);

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    const { data: biz } = await supabase.from("businesses").select("id, name").eq("slug", bizSlug).maybeSingle();
    if (!biz) return fail("Business not found.", 404);

    const { data: page } = await supabase.from("business_pages").select("is_published").eq("business_id", biz.id).maybeSingle();
    if (!page?.is_published) return fail("This page is not published.", 404);

    const { data: prods } = await supabase
      .from("products")
      .select("id, slug, name, description, image_path")
      .eq("business_id", biz.id)
      .eq("is_published", true);
    const product = (prods || []).find((p) => p.slug === prodSlug || p.id === prodSlug);
    if (!product) return fail("Product not found.", 404);
    if (!product.image_path) return fail("This product has no photo yet, so it cannot be previewed.", 422);

    const productUrl = supabase.storage.from(BUCKET).getPublicUrl(product.image_path).data.publicUrl;
    const pr = await fetch(productUrl);
    if (!pr.ok) return fail("Could not load the product photo.", 502);
    const productMime = (pr.headers.get("content-type") || "image/jpeg").split(";")[0];
    if (!OK_PRODUCT.includes(productMime)) return fail("This product's photo format is not supported for previews.", 422);

    const roomB64 = Buffer.from(await room.arrayBuffer()).toString("base64");
    const productB64 = Buffer.from(await pr.arrayBuffer()).toString("base64");

    const prompt = [
      "You are given two images.",
      "Image 1 is a photo of a customer's real room.",
      `Image 2 is a product photo of a piece of furniture: "${product.name}".`,
      product.description ? `Product notes: ${product.description}` : "",
      "Edit image 1 so the furniture from image 2 is placed naturally in the room, in a sensible position on the floor or wall.",
      "Keep the furniture's exact design, shape, colour, fabric and proportions from image 2.",
      "Match the room's perspective, scale, lighting and add realistic shadows and contact with the floor.",
      "Do not change the room itself: keep walls, floor, windows, lighting and existing objects the same, except where the new furniture hides them.",
      "Do not add people, text, logos or watermarks.",
      "Return only the edited photo of the room.",
    ].filter(Boolean).join(" ");

    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { inline_data: { mime_type: room.type, data: roomB64 } },
              { inline_data: { mime_type: productMime, data: productB64 } },
            ],
          },
        ],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    });

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("room-preview Gemini error", r.status, JSON.stringify(data).slice(0, 500));
      return fail("The AI service could not make a preview. Please try again.", 502);
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((p) => p.inlineData?.data || p.inline_data?.data);
    const inline = imagePart?.inlineData || imagePart?.inline_data;
    if (!inline?.data) {
      return fail("No preview was produced. Try a clearer, well-lit photo of the room.", 502);
    }

    const mime = inline.mimeType || inline.mime_type || "image/png";
    return NextResponse.json({ image: `data:${mime};base64,${inline.data}` });
  } catch (e) {
    console.error("room-preview error", e);
    return fail("Something went wrong. Please try again.", 500);
  }
}