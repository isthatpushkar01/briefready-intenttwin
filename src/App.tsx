import { lazy, Suspense } from 'react';
import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AppProvider, useApp } from './context/AppContext';
import { VoiceProvider } from './context/VoiceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Toast } from './components/Toast';
import { BrandLogo } from './components/BrandLogo';
import { LandingScreen } from './screens/LandingScreen';

// Lazy-load secondary & heavy workspace screens (Recharts, editors, etc.) for faster initial load
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const ClaraAssistant = lazy(() =>
  import('./components/ClaraAssistant').then((m) => ({ default: m.ClaraAssistant }))
);
const LoginScreen = lazy(() =>
  import('./screens/LoginScreen').then((m) => ({ default: m.LoginScreen }))
);
const SignUpScreen = lazy(() =>
  import('./screens/SignUpScreen').then((m) => ({ default: m.SignUpScreen }))
);
const ForgotPasswordScreen = lazy(() =>
  import('./screens/ForgotPasswordScreen').then((m) => ({ default: m.ForgotPasswordScreen }))
);
const ResetPasswordScreen = lazy(() =>
  import('./screens/ResetPasswordScreen').then((m) => ({ default: m.ResetPasswordScreen }))
);
const OnboardingScreen = lazy(() =>
  import('./screens/OnboardingScreen').then((m) => ({ default: m.OnboardingScreen }))
);
const DashboardScreen = lazy(() =>
  import('./screens/DashboardScreen').then((m) => ({ default: m.DashboardScreen }))
);
const RequestAnalyzerScreen = lazy(() =>
  import('./screens/RequestAnalyzerScreen').then((m) => ({ default: m.RequestAnalyzerScreen }))
);
const ProcessingScreen = lazy(() =>
  import('./screens/ProcessingScreen').then((m) => ({ default: m.ProcessingScreen }))
);
const RequirementAnalysisScreen = lazy(() =>
  import('./screens/RequirementAnalysisScreen').then((m) => ({ default: m.RequirementAnalysisScreen }))
);
const RequirementMapScreen = lazy(() =>
  import('./screens/RequirementMapScreen').then((m) => ({ default: m.RequirementMapScreen }))
);
const ClarificationCenterScreen = lazy(() =>
  import('./screens/ClarificationCenterScreen').then((m) => ({ default: m.ClarificationCenterScreen }))
);
const IntentTwinScreen = lazy(() =>
  import('./screens/IntentTwinScreen').then((m) => ({ default: m.IntentTwinScreen }))
);
const ConflictResolutionScreen = lazy(() =>
  import('./screens/ConflictResolutionScreen').then((m) => ({ default: m.ConflictResolutionScreen }))
);
const EditableBriefScreen = lazy(() =>
  import('./screens/EditableBriefScreen').then((m) => ({ default: m.EditableBriefScreen }))
);
const ReadinessOverviewScreen = lazy(() =>
  import('./screens/ReadinessOverviewScreen').then((m) => ({ default: m.ReadinessOverviewScreen }))
);
const ProjectHistoryScreen = lazy(() =>
  import('./screens/ProjectHistoryScreen').then((m) => ({ default: m.ProjectHistoryScreen }))
);
const ProjectDetailsScreen = lazy(() =>
  import('./screens/ProjectDetailsScreen').then((m) => ({ default: m.ProjectDetailsScreen }))
);
const NotificationsScreen = lazy(() =>
  import('./screens/NotificationsScreen').then((m) => ({ default: m.NotificationsScreen }))
);
const HelpScreen = lazy(() =>
  import('./screens/HelpScreen').then((m) => ({ default: m.HelpScreen }))
);
const InviteAcceptScreen = lazy(() =>
  import('./screens/InviteAcceptScreen').then((m) => ({ default: m.InviteAcceptScreen }))
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);
const ScopeIntelligenceScreen = lazy(() =>
  import('./screens/ScopeIntelligenceScreen').then((m) => ({ default: m.ScopeIntelligenceScreen }))
);
const AcceptanceTestingScreen = lazy(() =>
  import('./screens/AcceptanceTestingScreen').then((m) => ({ default: m.AcceptanceTestingScreen }))
);
const DependencyMapScreen = lazy(() =>
  import('./screens/DependencyMapScreen').then((m) => ({ default: m.DependencyMapScreen }))
);

function ScreenFallback() {
  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 p-6">
      <div className="w-10 h-10 rounded-2xl bg-mint-soft flex items-center justify-center border border-primary/20">
        <Loader2 className="w-5 h-5 text-primary animate-spin" />
      </div>
      <span className="text-xs font-medium text-on-surface-muted">Loading view...</span>
    </div>
  );
}

function AppRouter() {
  const { authReady, route, toast, clearToast, isAuthenticated } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-4 p-6">
        <BrandLogo showTwin />
        <div className="inline-flex items-center gap-2 text-sm text-on-surface-muted font-medium">
          <Loader2 className="w-4 h-4 text-primary animate-spin" />
          <span>Restoring your workspace session...</span>
        </div>
      </div>
    );
  }

  const screen = (() => {
    switch (route) {
      case 'landing':
        return <LandingScreen />;
      case 'login':
        return <LoginScreen />;
      case 'signup':
        return <SignUpScreen />;
      case 'forgot-password':
        return <ForgotPasswordScreen />;
      case 'reset-password':
        return <ResetPasswordScreen />;
      case 'onboarding':
        return <OnboardingScreen />;
      case 'dashboard':
        return <DashboardScreen />;
      case 'analyzer':
        return <RequestAnalyzerScreen />;
      case 'processing':
        return <ProcessingScreen />;
      case 'analysis':
        return <RequirementAnalysisScreen />;
      case 'requirement-map':
        return <RequirementMapScreen />;
      case 'clarification':
        return <ClarificationCenterScreen />;
      case 'intenttwin':
        return <IntentTwinScreen />;
      case 'conflicts':
        return <ConflictResolutionScreen />;
      case 'brief':
        return <EditableBriefScreen />;
      case 'readiness':
        return <ReadinessOverviewScreen />;
      case 'history':
        return <ProjectHistoryScreen />;
      case 'project-details':
        return <ProjectDetailsScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'help':
        return <HelpScreen />;
      case 'invite':
        return <InviteAcceptScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'scope-intelligence':
        return <ScopeIntelligenceScreen />;
      case 'acceptance-testing':
        return <AcceptanceTestingScreen />;
      case 'dependency-map':
        return <DependencyMapScreen />;
      default:
        return <LandingScreen />;
    }
  })();

  const showClara =
    isAuthenticated &&
    !['landing', 'login', 'signup', 'forgot-password', 'reset-password', 'processing'].includes(route);

  return (
    <>
      <Suspense fallback={<ScreenFallback />}>{screen}</Suspense>
      {showClara && <Suspense fallback={null}><ClaraAssistant /></Suspense>}
      {isAuthenticated && <Suspense fallback={null}><CommandPalette /></Suspense>}
      <Toast toast={toast} onClose={clearToast} />
    </>
  );
}

function MotionRoot({ children }: { children: React.ReactNode }) {
  const { reducedAnimations } = useTheme();
  return <MotionConfig reducedMotion={reducedAnimations ? 'always' : 'user'}>{children}</MotionConfig>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <MotionRoot>
          <AppProvider>
            <VoiceProvider>
              <AppRouter />
            </VoiceProvider>
          </AppProvider>
        </MotionRoot>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
