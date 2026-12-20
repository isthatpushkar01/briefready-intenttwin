import { AppProvider, useApp } from './context/AppContext';
import { Toast } from './components/Toast';
import { LandingScreen } from './screens/LandingScreen';
import { LoginScreen } from './screens/LoginScreen';
import { SignUpScreen } from './screens/SignUpScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { RequestAnalyzerScreen } from './screens/RequestAnalyzerScreen';
import { ProcessingScreen } from './screens/ProcessingScreen';
import { RequirementAnalysisScreen } from './screens/RequirementAnalysisScreen';
import { ClarificationCenterScreen } from './screens/ClarificationCenterScreen';
import { IntentTwinScreen } from './screens/IntentTwinScreen';
import { ConflictResolutionScreen } from './screens/ConflictResolutionScreen';
import { EditableBriefScreen } from './screens/EditableBriefScreen';
import { ReadinessOverviewScreen } from './screens/ReadinessOverviewScreen';
import { ProjectHistoryScreen } from './screens/ProjectHistoryScreen';
import { ProjectDetailsScreen } from './screens/ProjectDetailsScreen';
import { SettingsScreen } from './screens/SettingsScreen';

function AppRouter() {
  const { route, toast, clearToast } = useApp();

  const screen = (() => {
    switch (route) {
      case 'landing':
        return <LandingScreen />;
      case 'login':
        return <LoginScreen />;
      case 'signup':
        return <SignUpScreen />;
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
      case 'settings':
        return <SettingsScreen />;
      default:
        return <LandingScreen />;
    }
  })();

  return (
    <>
      {screen}
      <Toast toast={toast} onClose={clearToast} />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
