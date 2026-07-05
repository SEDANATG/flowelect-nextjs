'use client';

import { AuthProvider } from '@/hooks/useAuth';
import { Footer } from '@/components/layout/Footer';
import { SupportWidget } from '@/components/ui/SupportWidget';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <Footer />
      <SupportWidget />
    </AuthProvider>
  );
}
