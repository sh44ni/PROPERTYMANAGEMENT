import { redirect } from 'next/navigation';

// Root route — delegate to the dashboard group
export default function RootPage() {
  redirect('/dashboard');
}
