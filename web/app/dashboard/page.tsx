import { Suspense } from 'react';
import DashboardApp from '@/components/DashboardApp';

export const metadata = { title: 'Dashboard' };

export default function Dashboard() {
  return <Suspense fallback={null}><DashboardApp /></Suspense>;
}
