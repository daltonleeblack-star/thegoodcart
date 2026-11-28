import { LoginForm } from "./LoginForm";

export default function AdminLogin() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--deep-forest)", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <img src="/brand/logo-stacked-reversed.svg" alt="The Good Cart" style={{ height: 150, margin: "0 auto 24px" }} />
        <div className="card">
          <h1 style={{ fontSize: "1.5rem" }} className="mb-2">Admin sign in</h1>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
