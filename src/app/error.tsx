"use client";

// Menangkap error di halaman (di bawah root layout). Pesan error ditampilkan
// di layar supaya bisa dibaca dari HP.
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ padding: 24 }}>
      <h2>Terjadi error di halaman ini</h2>
      <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
        {error.name}: {error.message}
        {error.digest ? `\ndigest: ${error.digest}` : ""}
        {error.stack ? `\n\n${error.stack}` : ""}
      </pre>
      <button onClick={() => reset()}>Coba lagi</button>
    </div>
  );
}
