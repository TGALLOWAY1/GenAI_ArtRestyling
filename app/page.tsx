import { redirect } from "next/navigation";

export default function Home() {
  // Redirect to lab page - this is our simplified single-page app
  redirect('/lab');
}