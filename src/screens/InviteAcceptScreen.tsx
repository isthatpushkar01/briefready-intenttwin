import { useEffect, useState } from 'react';
import {
  GitCompareArrows,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import type { InvitationRecord } from '../types';

export function InviteAcceptScreen() {
  const { routeParams, lookupInvite, acceptProjectInvite, user, navigate } = useApp();
  const token = (routeParams.get('token') || '').trim();

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<InvitationRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token) {
        setError('Missing invitation token. Please open the full link sent to you.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const found = await lookupInvite(token);
        if (!active) return;
        if (!found) {
          setError('This invitation link could not be found or has expired.');
        } else if (found.status === 'revoked') {
          setError('This invitation link has been revoked by the project owner.');
        } else if (found.status === 'accepted') {
          setError('This invitation link has already been accepted.');
        } else if (found.expiresAt < Date.now()) {
          setError('This invitation link has expired. Ask the project owner for a new link.');
        } else {
          setInvite(found);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to verify invitation link.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [token, lookupInvite]);

  const emailMismatch =
    Boolean(invite?.invitedEmail) &&
    Boolean(user?.email) &&
    invite!.invitedEmail.toLowerCase() !== user!.email.toLowerCase();

  const handleAccept = async () => {
    if (!invite || accepting) return;
    setAccepting(true);
    setError(null);
    try {
      await acceptProjectInvite(invite);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <header className="h-16 bg-surface-card border-b border-outline px-4 sm:px-8 flex items-center justify-between gap-4">
        <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
          <BrandLogo showTwin />
        </button>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="text-sm font-semibold text-primary hover:underline cursor-pointer"
        >
          Go to Dashboard
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg p-7 sm:p-9 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-elevated)]">
          {loading ? (
            <div className="py-10 text-center flex flex-col items-center gap-3">
              <Loader2 className="w-7 h-7 text-primary animate-spin" />
              <div className="text-sm font-medium text-on-surface-muted">Verifying invitation link...</div>
            </div>
          ) : error && !invite ? (
            <div className="text-center flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-missing-bg text-missing flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h1 className="font-display font-bold text-xl text-navy">Invitation Unavailable</h1>
              <p className="text-sm text-on-surface-muted leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary transition-colors cursor-pointer"
              >
                Return to Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : invite ? (
            <div className="flex flex-col gap-5">
              <div className="w-12 h-12 rounded-2xl bg-mint-soft text-primary flex items-center justify-center">
                <GitCompareArrows className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold text-primary mb-1">IntentTwin Stakeholder Invite</div>
                <h1 className="font-display font-extrabold text-2xl text-navy tracking-tight">
                  {invite.projectName}
                </h1>
                <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
                  You have been invited to submit your independent perspective as the{' '}
                  <strong className="text-navy capitalize">{invite.role}</strong> stakeholder on this project.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-surface border border-outline flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2 text-on-surface">
                  <ShieldCheck className="w-4 h-4 text-confirmed shrink-0" />
                  <span>
                    Signed in as <strong>{user?.email || 'Not signed in'}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-muted">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Expires {new Date(invite.expiresAt).toLocaleString()}</span>
                </div>
              </div>

              {emailMismatch && (
                <div className="p-3.5 rounded-xl bg-missing-bg/70 border border-missing/30 text-xs text-on-missing-bg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-missing" />
                  <span>
                    This invite is restricted to <strong>{invite.invitedEmail}</strong>. Please sign in with that
                    email address to accept it.
                  </span>
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded-xl bg-missing-bg/70 border border-missing/30 text-xs text-on-missing-bg">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={accepting || emailMismatch}
                onClick={() => void handleAccept()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {accepting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Joining project...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Accept &amp; Open IntentTwin
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
