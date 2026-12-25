import { GeneratorClient } from "./GeneratorClient";

export default async function GeneratePage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  return <GeneratorClient initialType={type ?? "url"} />;
}
