import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { ThemeToggle } from "./ThemeToggle";
import { LogoutButton } from "./LogoutButton";

export async function Header() {
  const user = await getCurrentUser();
  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <Link href="/" className="brand"><i aria-hidden />QRimo</Link>
        <nav>
          <Link href="/generate">Generator</Link>
          <Link href="/pricing">Harga</Link>
          <Link href="/seo">Solusi</Link>
          {user ? <Link href="/dashboard">Dashboard</Link> : null}
          {user?.role === "ADMIN" ? <Link href="/admin">Admin</Link> : null}
        </nav>
        <div className="actions">
          <ThemeToggle />
          {user ? (
            <>
              <span className="muted">{user.name}</span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="btn ghost">Masuk</Link>
              <Link href="/login?mode=register" className="btn">Daftar gratis</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
