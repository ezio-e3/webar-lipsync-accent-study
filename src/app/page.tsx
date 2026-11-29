import { redirect } from "next/navigation";

// Participants may be given the bare site address - send them straight to
// the study instead of the create-next-app placeholder page.
export default function Home() {
  redirect("/experiment");
}
