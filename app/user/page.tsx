import { redirect } from "next/navigation";

export const metadata = {
  title: "Settings | JiffyCRM",
};

// The demo profile page was replaced by the real settings area.
export default function UserPage() {
  redirect("/settings");
}
