import { notFound, redirect } from "next/navigation";
import { getPublicUsernameById } from "@/lib/network/data";

// Legacy id-based profile URL. The canonical public URL is /u/<username>, which
// avoids exposing account ids; private or unknown profiles 404 here as well.
export const dynamic = "force-dynamic";

export default async function ProfileByIdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const username = await getPublicUsernameById(id);
  if (!username) notFound();
  redirect(`/u/${encodeURIComponent(username)}`);
}
