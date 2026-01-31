import { redirect } from 'next/navigation';

export default async function Page() {
  // Minimal Mode: Redirect immediately to projects list
  redirect('/projects');
}
