import { useEffect, useState } from 'react';
import { AuthModal } from './components/auth/AuthModal';
import { AuthProvider } from './context/AuthContext';
import { useTheme } from './hooks/useTheme';
import { LandingPage } from './pages/LandingPage';
import { Workspace } from './pages/Workspace';

type RouteView = 'landing' | 'workspace';

function getInitialRoute(): RouteView {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/workspace')) {
    return 'workspace';
  }
  return 'landing';
}

export function AppContent({ initialRoute }: { initialRoute?: RouteView }) {
  const { theme, setTheme } = useTheme();
  const [route, setRoute] = useState<RouteView>(() => initialRoute ?? getInitialRoute());

  useEffect(() => {
    const onPopState = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigateTo(next: RouteView) {
    setRoute(next);
    if (typeof window !== 'undefined' && window.history?.pushState) {
      const targetPath = next === 'workspace' ? '/workspace' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  }

  return (
    <>
      {route === 'workspace' ? (
        <Workspace
          theme={theme}
          onThemeChange={setTheme}
          onGoHome={() => navigateTo('landing')}
        />
      ) : (
        <LandingPage
          theme={theme}
          onThemeChange={setTheme}
          onOpenWorkspace={() => navigateTo('workspace')}
        />
      )}
      <AuthModal />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
