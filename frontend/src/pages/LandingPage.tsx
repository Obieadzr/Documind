import { useEffect, useState } from 'react';
import { ArchitectureSection } from '../components/landing/ArchitectureSection';
import { Footer } from '../components/landing/Footer';
import { HeroSection } from '../components/landing/HeroSection';
import { InteractiveDemoTabs } from '../components/landing/InteractiveDemoTabs';
import { Navbar } from '../components/landing/Navbar';
import { StackStrip } from '../components/landing/StackStrip';
import { getHealth } from '../services/api';
import type { HealthStatus, ThemeMode } from '../types/documind';

interface LandingPageProps {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onOpenWorkspace: () => void;
}

export function LandingPage({
  theme,
  onThemeChange,
  onOpenWorkspace,
}: LandingPageProps) {
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    let active = true;
    getHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-dm-bg text-dm-text">
      <Navbar
        theme={theme}
        onThemeChange={onThemeChange}
        onOpenWorkspace={onOpenWorkspace}
      />
      <main className="flex-1">
        <HeroSection health={health} onOpenWorkspace={onOpenWorkspace} />
        <StackStrip />
        <InteractiveDemoTabs onOpenWorkspace={onOpenWorkspace} />
        <ArchitectureSection onOpenWorkspace={onOpenWorkspace} />
      </main>
      <Footer onOpenWorkspace={onOpenWorkspace} />
    </div>
  );
}
