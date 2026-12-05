import { redirect } from "next/navigation";

// proxy.ts sends signed-in users to their dashboard; everyone else lands on the login page.
export default function Home() {
  redirect("/login");
}
