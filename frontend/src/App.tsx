import { useEffect, useState } from 'react';
import { AuthModal } from './components/auth/AuthModal';
import { AuthProvider } from './context/AuthContext';
import { useTheme } from './hooks/useTheme';
import { LandingPage } from './pages/LandingPage';
import { Workspace } from './pages/Workspace';
import { getHealth } from './services/api';

type RouteView = 'landing' | 'workspace';

function getInitialRoute(): RouteView {
  if (typeof window !== 'undefined') {
    if (
      window.location.pathname.startsWith('/workspace') ||
      window.location.hash === '#/workspace' ||
      window.location.search.includes('view=workspace')
    ) {
      return 'workspace';
    }
  }
  return 'landing';
}

export function AppContent({ initialRoute }: { initialRoute?: RouteView }) {
  const { theme, setTheme } = useTheme();
  const [route, setRoute] = useState<RouteView>(() => initialRoute ?? getInitialRoute());

  useEffect(() => {
    const onRouteChange = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  // Warm the backend container early if it scaled to zero while idle
  useEffect(() => {
    if (route === 'workspace') {
      void getHealth().catch(() => {});
    }
  }, [route]);

  function navigateTo(next: RouteView) {
    setRoute(next);
    if (typeof window !== 'undefined' && window.history?.pushState) {
      const targetUrl = next === 'workspace' ? '/#/workspace' : '/';
      const currentUrl = `${window.location.pathname}${window.location.hash}`;
      if (currentUrl !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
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
