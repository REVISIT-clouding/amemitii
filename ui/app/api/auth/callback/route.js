
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_failed", request.url)
    );
  }

  const supabase = await createClient();

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_failed", request.url)
    );
  }

  const { data: { user }, error: userError } =
    await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Check whether this user already owns a business.
  const { data: membership, error: membershipError } = await supabase
    .from("business_members")
    .select("business_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    return NextResponse.redirect(
      new URL("/login?error=business_lookup_failed", request.url)
    );
  }

  if (membership) {
    return NextResponse.redirect(
      new URL("/business/dashboard", request.url)
    );
  }

  const businessName = user.user_metadata?.business_name;
  const businessSlug = user.user_metadata?.business_slug;

  if (!businessName || !businessSlug) {
    return NextResponse.redirect(
      new URL("/signup?error=missing_business_details", request.url)
    );
  }

  const { error: businessError } = await supabase.rpc(
    "create_business",
    {
      business_name: businessName,
      business_slug: businessSlug,
    }
  );

  if (businessError) {
    return NextResponse.redirect(
      new URL(
        `/signup?error=${encodeURIComponent(businessError.message)}`,
        request.url
      )
    );
  }

  return NextResponse.redirect(
    new URL("/business/dashboard", request.url)
  );
}
