
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function updateBusinessName(value) {
    setBusinessName(value);
    setSlug(
      value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  }

  async function handleSignup(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
      setError("Please enter a valid business URL.");
      return;
    }

    setLoading(true);

    try {
      const { data, error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            business_name: businessName.trim(),
            business_slug: slug,
          },
        },
      });

      if (signupError) throw signupError;

      if (data.session) {
        const { error: businessError } = await supabase.rpc(
          "create_business",
          {
            business_name: businessName.trim(),
            business_slug: slug,
          }
        );

        if (businessError) throw businessError;

        router.replace(`/business/${slug}/dashboard`);
        return;
      }

      setMessage(
        "Your account has been created. Check your email and confirm your address to finish setting up your business."
      );
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <a href="/" className="auth-logo">AMENITII</a>
        <p className="auth-eyebrow">YOUR BUSINESS, REIMAGINED</p>
        <h1>Create your account</h1>
        <p className="auth-description">
          Set up your furniture business on Amenitii.
        </p>

        <form onSubmit={handleSignup} className="auth-form">
          <label>Business name</label>
          <input
            value={businessName}
            onChange={(e) => updateBusinessName(e.target.value)}
            placeholder="e.g. Alims Furniture Works"
            required
          />

          <label>Business URL</label>
          <div className="slug-field">
            <span>amenitii.com/</span>
            <input
              value={slug}
              onChange={(e) => setSlug(
                e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")
              )}
              placeholder="your-business"
              required
            />
          </div>

          <label>Email address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            minLength={8}
            required
          />

          {error && <p className="auth-error">{error}</p>}
          {message && <p className="auth-success">{message}</p>}

          <button disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <a href="/login">Log in</a>
        </p>
      </div>
    </main>
  );
}
