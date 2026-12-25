"use client";

// Menangkap error yang terjadi di root layout. Pesan error ditampilkan di layar
// supaya bisa dibaca dari HP tanpa DevTools.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body
        style={{
          fontFamily: "sans-serif",
          padding: 24,
          background: "#0b1020",
          color: "#eef2ff",
        }}
      >
        <h2>Terjadi error</h2>
        <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
          {error.name}: {error.message}
          {error.digest ? `\ndigest: ${error.digest}` : ""}
          {error.stack ? `\n\n${error.stack}` : ""}
        </pre>
        <button onClick={() => reset()}>Coba lagi</button>
      </body>
    </html>
  );
}
