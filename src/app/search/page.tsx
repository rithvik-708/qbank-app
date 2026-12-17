import { redirect } from "next/navigation";

/** Search now lives in the Question Bank; keep old links working. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim();
  redirect(q ? `/bank?q=${encodeURIComponent(q)}` : "/bank");
}
