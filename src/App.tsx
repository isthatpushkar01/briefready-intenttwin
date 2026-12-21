import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider, useApp } from './context/AppContext';
import { VoiceProvider } from './context/VoiceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Toast } from './components/Toast';
import { CommandPalette } from './components/CommandPalette';
import { ClaraAssistant } from './components/ClaraAssistant';
import { BrandLogo } from './components/BrandLogo';
import { LandingScreen } from './screens/LandingScreen';
import { LoginScreen } from './screens/LoginScreen';
import { SignUpScreen } from './screens/SignUpScreen';
import { ForgotPasswordScreen } from './screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from './screens/ResetPasswordScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { RequestAnalyzerScreen } from './screens/RequestAnalyzerScreen';
import { ProcessingScreen } from './screens/ProcessingScreen';
import { RequirementAnalysisScreen } from './screens/RequirementAnalysisScreen';
import { RequirementMapScreen } from './screens/RequirementMapScreen';
import { ClarificationCenterScreen } from './screens/ClarificationCenterScreen';
import { IntentTwinScreen } from './screens/IntentTwinScreen';
import { ConflictResolutionScreen } from './screens/ConflictResolutionScreen';
import { EditableBriefScreen } from './screens/EditableBriefScreen';
import { ReadinessOverviewScreen } from './screens/ReadinessOverviewScreen';
import { ProjectHistoryScreen } from './screens/ProjectHistoryScreen';
import { ProjectDetailsScreen } from './screens/ProjectDetailsScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { HelpScreen } from './screens/HelpScreen';
import { InviteAcceptScreen } from './screens/InviteAcceptScreen';
import { SettingsScreen } from './screens/SettingsScreen';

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
      default:
        return <LandingScreen />;
    }
  })();

  const showClara =
    isAuthenticated &&
    !['landing', 'login', 'signup', 'forgot-password', 'reset-password', 'processing'].includes(route);

  return (
    <>
      {screen}
      {showClara && <ClaraAssistant />}
      <CommandPalette />
      <Toast toast={toast} onClose={clearToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <AppProvider>
            <VoiceProvider>
              <AppRouter />
            </VoiceProvider>
          </AppProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
