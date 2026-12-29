import { redirect } from "next/navigation";

// The Jumuiya registry is an administration function, not a public church page.
export default function JumuiyaPage() {
  redirect("/admin/community");
}
