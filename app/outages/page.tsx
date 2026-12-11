import { redirect } from "next/navigation";

// Outages now live in the main tab bar.
export default function OutagesPage() {
  redirect("/#outages");
}
