"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // 1. Authenticate user
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) throw loginError;

      const user = data.user;

      if (!user) {
        throw new Error("Could not retrieve your account.");
      }

      // 2. Find the business linked to this account
      const { data: memberships, error: membershipError } =
        await supabase
          .from("business_members")
          .select(`
            role,
            businesses (
              id,
              name,
              slug
            )
          `)
          .eq("user_id", user.id)
          .limit(2);

      if (membershipError) throw membershipError;

      const validMemberships = (memberships || []).filter(
        (entry) => entry.businesses
      );

      if (!validMemberships.length) {
        throw new Error(
          "No business is linked to this account."
        );
      }

      if (validMemberships.length > 1) {
        throw new Error(
          "Your account belongs to multiple businesses. Business selection is required."
        );
      }

      // 3. Get the actual business slug
      const business = validMemberships[0].businesses;
      const businessSlug = business.slug;

      if (!businessSlug) {
        throw new Error("Your business does not have a valid URL slug.");
      }

      // 4. Redirect to the correct dashboard
      router.replace(`/business/${businessSlug}/dashboard`);

    } catch (err) {
      setError(err.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <a href="/" className="auth-logo">AMENITII</a>

        <p className="auth-eyebrow">WELCOME BACK</p>
        <h1>Log in</h1>

        <p className="auth-description">
          Access your business dashboard.
        </p>

        <form onSubmit={handleLogin} className="auth-form">
          <label>Email address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button disabled={loading}>
            {loading ? "Signing in..." : "Log in"}
          </button>
        </form>

        <p className="auth-footer">
          New to Amenitiit?{" "}
          <a href="/signup">Create an account</a>
        </p>
      </div>
    </main>
  );
}