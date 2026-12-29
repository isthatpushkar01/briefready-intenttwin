import { ReviewDialog, Entry } from '../components/ReviewDialog';
import {editedCriterion} from '../lib/releaseChecks';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Sparkles,
  Plus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Download,
  Printer,
  Search,
  Loader2,
  Trash2,
  FilePlus2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton, EmptyStateIllustration } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { authenticatedFetch, parseApiErrorResponse } from '../lib/apiClient';
import { computeTestingProgress } from '../lib/scopeEngine';
import {
  deleteAcceptanceCriterion,
  deleteTestCase,
  fetchAcceptanceCriteria,
  fetchTestCases,
  saveAcceptanceCriterion,
  saveTestCase,
} from '../lib/round3Repo';
import type {
  AcceptanceCriterionRecord,
  TestCaseRecord,
  TestExecutionStatus,
} from '../types';

function csvCell(val: unknown): string {
  let raw = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(raw)) {
    raw = `'${raw}`;
  }
  const s = raw.replace(/"/g, '""');
  return `"${s}"`;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AcceptanceTestingScreen() {
  const { activeProject, user, navigate, showToast } = useApp();

  const [edit,setEdit]=useState<AcceptanceCriterionRecord|TestCaseRecord|null>(null);
  const [editError,setEditError]=useState('');
  const [busy,setBusy]=useState(false);
  const [tab, setTab] = useState<'criteria' | 'tests' | 'report'>('criteria');
  const [criteria, setCriteria] = useState<AcceptanceCriterionRecord[]>([]);
  const [testCases, setTestCases] = useState<TestCaseRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [genCriteriaBusy, setGenCriteriaBusy] = useState(false);
  const [genTestsBusy, setGenTestsBusy] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const [statusFilter, setStatusFilter] = useState<'all' | TestExecutionStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Manual Criterion Form
  const [showAddCriterion, setShowAddCriterion] = useState(false);
  const [manReqId, setManReqId] = useState('');
  const [manGiven, setManGiven] = useState('');
  const [manWhen, setManWhen] = useState('');
  const [manThen, setManThen] = useState('');

  const projectId = activeProject?.id || null;

  const loadData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [cList, tList] = await Promise.all([
        fetchAcceptanceCriteria(projectId),
        fetchTestCases(projectId),
      ]);
      setCriteria(cList);
      setTestCases(tList);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load acceptance & testing data.';
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [projectId, showToast]);

  useEffect(() => {
    setCriteria([]);
    setTestCases([]);
    setLoadError(null);
    setNoteDrafts({});
    setSearchQuery('');
    setStatusFilter('all');
    setShowAddCriterion(false);
    setManGiven('');
    setManWhen('');
    setManThen('');
    setManReqId('');
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchAcceptanceCriteria(projectId), fetchTestCases(projectId)])
      .then(([cList, tList]) => {
        if (cancelled) return;
        setCriteria(cList);
        setTestCases(tList);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to load acceptance & testing data.';
        setLoadError(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const progress = useMemo(
    () =>
      computeTestingProgress({
        requirements: activeProject?.requirements || [],
        criteria,
        testCases,
      }),
    [activeProject?.requirements, criteria, testCases]
  );

  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return testCases.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.reqTitle.toLowerCase().includes(q) &&
        !t.testType.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [testCases, statusFilter, searchQuery]);

  if (!activeProject) {
    return (
      <WorkspaceLayout breadcrumb="Acceptance & Testing">
        <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center max-w-xl mx-auto flex flex-col items-center">
          <EmptyStateIllustration variant="document" />
          <h1 className="font-display font-bold text-xl text-navy mt-4">No project selected</h1>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Select or create a project to generate Given–When–Then acceptance criteria and test cases.
          </p>
          <ActionButton
            onClick={() => navigate('analyzer')}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Analyze First Request
          </ActionButton>
        </div>
      </WorkspaceLayout>
    );
  }

  const confirmedReqs = activeProject.requirements.filter((r) => r.classification === 'confirmed');

  const submitEdit=async (data:FormData)=>{
    if(!edit || busy || edit.projectId!==activeProject.id) return;
    setBusy(true);setEditError('');
    const read=(key:string)=>String(data.get(key)??'').trim();
    try{
      if('givenText' in edit){
        const req=confirmedReqs.find(r=>r.id===read('reqId'));
        if(!req) throw Error('Choose a confirmed requirement.');
        await saveAcceptanceCriterion(editedCriterion({...edit,reqId:req.id,reqTitle:req.title,evidenceQuote:req.quote,
          title:read('title'),givenText:read('given'),whenText:read('when'),thenText:read('then'),
          assumptionsRequiringApproval:read('explanation')}));
      }else{
        const steps=read('steps').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
        if(!steps.length || !read('expected')) throw Error('Enter steps and expected results.');
        const changed=JSON.stringify(steps)!==JSON.stringify(edit.steps)||read('expected')!==edit.expectedResult||read('pre')!==edit.preconditions;
        await saveTestCase({...edit,steps,preconditions:read('pre'),expectedResult:read('expected'),testerNotes:read('notes'),
          ...(changed && edit.status!=='Not Run'?{needsReview:true,status:'Needs Review' as const}:{})});
        setNoteDrafts(old=>{const copy={...old};delete copy[edit.id];return copy});
      }
      setEdit(null);await loadData();showToast('Changes saved.');
    }catch(e){setEditError(e instanceof Error?e.message:'Save failed. Retry.')}finally{setBusy(false)}
  };
  const handleGenerateCriteria = async () => {
    if (genCriteriaBusy || !user?.uid) return;
    if (confirmedReqs.length === 0) {
      showToast('Confirm at least one requirement before generating acceptance criteria.', 'error');
      return;
    }
    setGenCriteriaBusy(true);
    try {
      const res = await authenticatedFetch(`/api/projects/${activeProject.id}/acceptance/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requirements: activeProject.requirements }),
      });
      if (!res.ok) throw await parseApiErrorResponse(res, 'Could not generate acceptance criteria.');
      const data = await res.json();
      const generated = Array.isArray(data.criteria) ? data.criteria : [];
      let addedCount = 0;
      for (const c of generated) {
        const duplicate = criteria.some(
          (ex) =>
            ex.reqId === c.reqId &&
            ex.thenText.trim().toLowerCase() === String(c.thenText || '').trim().toLowerCase()
        );
        if (duplicate) continue;
        await saveAcceptanceCriterion({
          projectId: activeProject.id,
          ownerId: activeProject.ownerId,
          reqId: c.reqId,
          reqTitle: c.reqTitle,
          givenText: c.givenText,
          whenText: c.whenText,
          thenText: c.thenText,
          evidenceQuote: c.evidenceQuote || '',
          approvalStatus: 'proposed',
          verificationStatus: 'unverified',
          assumptionsRequiringApproval: c.assumptionsRequiringApproval || '',
          source: 'ai',
          needsReview: false,
        });
        addedCount += 1;
      }
      await loadData();
      showToast(`Generated ${addedCount} proposed acceptance criteria.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate criteria.', 'error');
    } finally {
      setGenCriteriaBusy(false);
    }
  };

  const handleAddManualCriterion = async () => {
    if (!manGiven.trim() || !manWhen.trim() || !manThen.trim()) {
      showToast('Fill Given, When, and Then fields.', 'error');
      return;
    }
    const reqObj = confirmedReqs.find((r) => r.id === manReqId) || confirmedReqs[0];
    try {
      await saveAcceptanceCriterion({
        projectId: activeProject.id,
        ownerId: activeProject.ownerId,
        reqId: reqObj?.id || 'manual',
        reqTitle: reqObj?.title || 'Manual Requirement',
        givenText: manGiven.trim(),
        whenText: manWhen.trim(),
        thenText: manThen.trim(),
        evidenceQuote: reqObj?.quote || '',
        approvalStatus: 'proposed',
        verificationStatus: 'unverified',
        assumptionsRequiringApproval: '',
        source: 'user',
        needsReview: false,
      });
      setShowAddCriterion(false);
      setManGiven('');
      setManWhen('');
      setManThen('');
      await loadData();
      showToast('Manual criterion added.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add criterion.', 'error');
    }
  };

  const handleUpdateCriterionStatus = async (
    c: AcceptanceCriterionRecord,
    approvalStatus: AcceptanceCriterionRecord['approvalStatus']
  ) => {
    try {
      await saveAcceptanceCriterion({ ...c, approvalStatus, needsReview: approvalStatus === 'needs_review' });
      await loadData();
      showToast(`Criterion marked ${approvalStatus.replace('_', ' ')}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update criterion.', 'error');
    }
  };

  const handleGenerateTests = async () => {
    if (genTestsBusy || !user?.uid) return;
    setGenTestsBusy(true);
    try {
      const res = await authenticatedFetch(`/api/projects/${activeProject.id}/tests/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requirements: activeProject.requirements,
          criteria: criteria.filter((c) => c.approvalStatus !== 'rejected'),
        }),
      });
      if (!res.ok) throw await parseApiErrorResponse(res, 'Could not generate test cases.');
      const data = await res.json();
      const generated = Array.isArray(data.testCases) ? data.testCases : [];
      let addedCount = 0;
      for (const t of generated) {
        const dup = testCases.some(
          (ex) => ex.reqId === t.reqId && ex.title.trim().toLowerCase() === String(t.title).trim().toLowerCase()
        );
        if (dup) continue;
        await saveTestCase({
          projectId: activeProject.id,
          ownerId: activeProject.ownerId,
          reqId: t.reqId,
          reqTitle: t.reqTitle,
          criterionId: t.criterionId || '',
          title: t.title,
          preconditions: t.preconditions || '',
          steps: Array.isArray(t.steps) ? t.steps : [],
          expectedResult: t.expectedResult || '',
          actualResult: '',
          priority: t.priority || 'medium',
          testType: t.testType || 'functional',
          status: 'Not Run',
          testerNotes: '',
          needsReview: false,
          source: 'ai',
        });
        addedCount += 1;
      }
      await loadData();
      setTab('tests');
      showToast(`Generated ${addedCount} proposed test cases (status: Not Run).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate test cases.', 'error');
    } finally {
      setGenTestsBusy(false);
    }
  };

  const handleSetTestStatus = async (tc: TestCaseRecord, status: TestExecutionStatus) => {
    const pendingNote = noteDrafts[tc.id] !== undefined ? noteDrafts[tc.id] : tc.testerNotes;
    try {
      await saveTestCase({ ...tc, status, testerNotes: pendingNote, needsReview: status === 'Needs Review' });
      await loadData();
      setNoteDrafts((prev) => {
        if (!(tc.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[tc.id];
        return copy;
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update test status.', 'error');
    }
  };

  const handleSaveNotes = async (tc: TestCaseRecord, testerNotes: string) => {
    try {
      await saveTestCase({ ...tc, testerNotes });
      await loadData();
      setNoteDrafts((prev) => {
        if (!(tc.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[tc.id];
        return copy;
      });
      showToast('Tester notes saved.');
    } catch {
      showToast('Could not save tester notes.', 'error');
    }
  };

  const handleDeleteCriterion = async (id: string) => {
    try {
      await deleteAcceptanceCriterion(activeProject.id, id);
      setCriteria((prev) => prev.filter((x) => x.id !== id));
      showToast('Acceptance criterion deleted.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete criterion.', 'error');
    }
  };

  const handleDeleteTestCase = async (id: string) => {
    try {
      await deleteTestCase(activeProject.id, id);
      setTestCases((prev) => prev.filter((x) => x.id !== id));
      showToast('Test case deleted.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete test case.', 'error');
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Project', activeProject.name, `v${activeProject.currentVersion || 1}`],
      ['Type', 'ID', 'Linked Requirement', 'Title / Criterion', 'Status', 'Priority / Source', 'Notes / Evidence'],
      ...criteria.map((c) => [
        'Criterion',
        c.id,
        c.title || c.reqTitle,
        `GIVEN ${c.givenText} WHEN ${c.whenText} THEN ${c.thenText}`,
        c.approvalStatus,
        c.source,
        c.evidenceQuote,
      ]),
      ...testCases.map((t) => [
        'Test Case',
        t.id,
        t.reqTitle,
        t.title,
        t.status,
        t.priority,
        t.testerNotes,
      ]),
    ];
    downloadCsv(`${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-testing-report.csv`, rows);
    showToast('Testing report CSV exported.');
  };

  const pctDisplay = (v: number | null) => (v === null ? 'Not yet available' : `${v}%`);

  return (
    <WorkspaceLayout
      breadcrumb="Acceptance & Testing"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-primary mb-1">
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Acceptance &amp; Testing · {activeProject.name} (v{activeProject.currentVersion || 1})</span>
            </div>
            <h1 className="font-display font-extrabold text-[clamp(1.6rem,3vw,2.1rem)] text-navy tracking-tight">
              Acceptance Criteria &amp; Test Cases
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              Generated strictly from confirmed client requirements. AI-generated tests always start as <strong>Not Run</strong>.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-surface-subtle border border-outline self-start sm:self-auto">
            {(['criteria', 'tests', 'report'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  tab === t ? 'bg-surface-card text-navy shadow-xs' : 'text-on-surface-muted hover:text-navy'
                }`}
              >
                {t === 'criteria' ? `Criteria (${criteria.length})` : t === 'tests' ? `Tests (${testCases.length})` : 'Progress'}
              </button>
            ))}
          </div>
        </div>

        {/* Real Progress Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Requirement Coverage</div>
            <div className="text-2xl font-display font-extrabold text-navy mt-1 tabular-nums">
              {pctDisplay(progress.requirementCoveragePct)}
            </div>
            <div className="text-[11px] text-on-surface-muted mt-0.5">
              {progress.requirementsWithApprovedCriteria} / {progress.totalConfirmedRequirements} confirmed reqs
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Test Execution Progress</div>
            <div className="text-2xl font-display font-extrabold text-navy mt-1 tabular-nums">
              {pctDisplay(progress.testExecutionProgressPct)}
            </div>
            <div className="text-[11px] text-on-surface-muted mt-0.5">
              {progress.passedCount + progress.failedCount} / {progress.totalTestCases} executed
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Test Pass Rate</div>
            <div className="text-2xl font-display font-extrabold text-confirmed mt-1 tabular-nums">
              {pctDisplay(progress.testPassRatePct)}
            </div>
            <div className="text-[11px] text-on-surface-muted mt-0.5">
              {progress.passedCount} passed · {progress.failedCount} failed
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-surface-card border border-outline">
            <div className="text-[11px] font-semibold text-on-surface-muted">Open / Outdated</div>
            <div className="text-2xl font-display font-extrabold text-unclear mt-1 tabular-nums">
              {progress.needsReviewCount + progress.blockedCount}
            </div>
            <div className="text-[11px] text-on-surface-muted mt-0.5">
              {progress.needsReviewCount} needs review · {progress.blockedCount} blocked
            </div>
          </div>
        </div>

        {loadError && (
          <div role="alert" className="p-3.5 rounded-2xl bg-missing-bg border border-missing/35 text-xs text-on-missing-bg flex flex-wrap items-center justify-between gap-2">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3 py-1 rounded-lg bg-missing text-white font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading && (
          <div className="p-6 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading records...
          </div>
        )}

        {tab === 'criteria' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-on-surface-muted">
                <strong>{confirmedReqs.length}</strong> confirmed requirement(s) eligible for criteria generation.
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCriterion((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Manual
                </button>
                <ActionButton
                  disabled={genCriteriaBusy || confirmedReqs.length === 0}
                  onClick={() => void handleGenerateCriteria()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {genCriteriaBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {genCriteriaBusy ? 'Generating...' : 'Generate Criteria'}
                </ActionButton>
              </div>
            </div>

            {showAddCriterion && (
              <div className="p-5 rounded-2xl bg-surface-card border border-primary/30 flex flex-col gap-3">
                <div className="text-sm font-bold text-navy">Add Manual Acceptance Criterion</div>
                <select
                  value={manReqId || confirmedReqs[0]?.id || ''}
                  onChange={(e) => setManReqId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-outline bg-surface text-xs text-navy"
                >
                  {confirmedReqs.length === 0 && <option value="">No confirmed requirements</option>}
                  {confirmedReqs.map((r) => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </select>
                <div className="grid sm:grid-cols-3 gap-2">
                  <input value={manGiven} onChange={(e) => setManGiven(e.target.value)} placeholder="Given..." className="px-3 py-2 rounded-xl border border-outline bg-surface text-xs" />
                  <input value={manWhen} onChange={(e) => setManWhen(e.target.value)} placeholder="When..." className="px-3 py-2 rounded-xl border border-outline bg-surface text-xs" />
                  <input value={manThen} onChange={(e) => setManThen(e.target.value)} placeholder="Then..." className="px-3 py-2 rounded-xl border border-outline bg-surface text-xs" />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowAddCriterion(false)} className="px-3 py-1.5 rounded-lg border border-outline text-xs font-semibold cursor-pointer">Cancel</button>
                  <button type="button" onClick={() => void handleAddManualCriterion()} className="px-4 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold cursor-pointer">Save Criterion</button>
                </div>
              </div>
            )}

            {criteria.length === 0 ? (
              <div className="p-10 rounded-2xl bg-surface-card border border-outline text-center text-sm text-on-surface-muted">
                No acceptance criteria yet. Click <strong>Generate Criteria</strong> to convert confirmed requirements into Given–When–Then conditions.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {criteria.map((c) => (
                  <div
                    key={c.id}
                    className={`p-5 rounded-2xl bg-surface-card border flex flex-col gap-3 ${
                      c.needsReview ? 'border-unclear/50' : 'border-outline'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-primary">{c.title || c.reqTitle}</span>
                          <button className="font-semibold text-primary" onClick={()=>{setEditError('');setEdit(c)}}>Edit Criterion</button>
                          <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-outline text-[10px] font-bold uppercase text-on-surface-muted">
                            {c.approvalStatus.replace('_', ' ')}
                          </span>
                          {c.needsReview && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-unclear-bg/70 text-unclear text-[10px] font-bold">
                              <AlertTriangle className="w-3 h-3" /> Requirement Changed — Review
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleUpdateCriterionStatus(c, 'approved')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-confirmed-bg/70 text-confirmed text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateCriterionStatus(c, 'rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-missing-bg/70 text-missing text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" /> Reject
                        </button>
                        <button
                          type="button"
                          aria-label="Delete criterion"
                          onClick={() => void handleDeleteCriterion(c.id)}
                          className="p-1.5 rounded-lg text-on-surface-muted hover:text-missing cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-surface border border-outline">
                        <span className="font-bold text-navy block mb-0.5">Given</span>
                        {c.givenText}
                      </div>
                      <div className="p-2.5 rounded-xl bg-surface border border-outline">
                        <span className="font-bold text-navy block mb-0.5">When</span>
                        {c.whenText}
                      </div>
                      <div className="p-2.5 rounded-xl bg-surface border border-outline">
                        <span className="font-bold text-navy block mb-0.5">Then</span>
                        {c.thenText}
                      </div>
                    </div>

                    {c.assumptionsRequiringApproval && (
                      <div className="text-[11px] px-3 py-2 rounded-xl bg-unclear-bg/50 border border-unclear/30 text-on-unclear-bg">
                        {c.assumptionsRequiringApproval}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'tests' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search test cases..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-outline bg-surface-card text-xs"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | TestExecutionStatus)}
                  className="px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy"
                >
                  <option value="all">All Statuses</option>
                  <option value="Not Run">Not Run</option>
                  <option value="Passed">Passed</option>
                  <option value="Failed">Failed</option>
                  <option value="Blocked">Blocked</option>
                  <option value="Needs Review">Needs Review</option>
                </select>
              </div>
              <ActionButton
                disabled={genTestsBusy || confirmedReqs.length === 0}
                onClick={() => void handleGenerateTests()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {genTestsBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {genTestsBusy ? 'Generating...' : 'Generate Test Cases'}
              </ActionButton>
            </div>

            {filteredTests.length === 0 ? (
              <div className="p-10 rounded-2xl bg-surface-card border border-outline text-center text-sm text-on-surface-muted">
                No matching test cases yet. Click <strong>Generate Test Cases</strong> to create proposed verification scenarios.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredTests.map((tc) => (
                  <div
                    key={tc.id}
                    className={`p-5 rounded-2xl bg-surface-card border flex flex-col gap-3 ${
                      tc.needsReview || tc.status === 'Needs Review' ? 'border-unclear/50' : 'border-outline'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 rounded-md bg-surface-subtle border border-outline text-[10px] font-bold uppercase text-on-surface-muted">
                            {tc.testType.replace('_', ' ')}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-mint-soft text-primary text-[10px] font-bold uppercase">
                            {tc.priority}
                          </span>
                          <span className="text-[11px] font-medium text-on-surface-muted">
                            {tc.reqTitle}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-sm text-navy">{tc.title}</h3>
                        {tc.needsReview && <strong className="text-unclear text-xs">Needs Review</strong>}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['Passed', 'Failed', 'Blocked'] as TestExecutionStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void handleSetTestStatus(tc, st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                              tc.status === st
                                ? st === 'Passed'
                                  ? 'bg-confirmed text-white border-confirmed'
                                  : st === 'Failed'
                                    ? 'bg-missing text-white border-missing'
                                    : 'bg-unclear text-white border-unclear'
                                : 'bg-surface border-outline text-navy hover:bg-surface-subtle'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                        <button className="font-semibold text-primary text-xs" onClick={()=>{setEditError('');setEdit(tc)}}>Edit Test Case</button>
                        <button
                          type="button"
                          title="Reset to Not Run"
                          onClick={() => void handleSetTestStatus(tc, 'Not Run')}
                          className="p-1.5 rounded-lg border border-outline text-on-surface-muted hover:text-navy cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete test case"
                          onClick={() => void handleDeleteTestCase(tc.id)}
                          className="p-1.5 rounded-lg text-on-surface-muted hover:text-missing cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {tc.steps.length > 0 && (
                      <ol className="list-decimal pl-5 text-xs text-on-surface-muted space-y-0.5">
                        {tc.steps.map((s, i) => <li key={i}>{s}</li>)}
                      </ol>
                    )}

                    <div className="text-xs p-2.5 rounded-xl bg-surface border border-outline">
                      <strong className="text-navy">Expected:</strong> {tc.expectedResult}
                    </div>

                    <input
                      value={noteDrafts[tc.id] !== undefined ? noteDrafts[tc.id] : tc.testerNotes}
                      placeholder="Add manual tester notes (saves on blur or status update)..."
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [tc.id]: e.target.value }))}
                      onBlur={(e) => {
                        if (e.target.value !== tc.testerNotes) {
                          void handleSaveNotes(tc, e.target.value);
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl border border-outline bg-surface text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'report' && (
          <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
            <h2 className="font-display font-bold text-lg text-navy">Verification Summary</h2>
            <p className="text-xs text-on-surface-muted">
              Note: These metrics cover proposed test cases generated for <strong>{activeProject.name}</strong> — separate from automated QA tests run against BriefReady itself.
            </p>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-surface border border-outline">
                <div className="font-bold text-navy">Formula — Requirement Coverage</div>
                <p className="text-on-surface-muted mt-1">
                  Approved-criteria reqs / Total confirmed reqs = {progress.requirementsWithApprovedCriteria} / {progress.totalConfirmedRequirements} ({pctDisplay(progress.requirementCoveragePct)})
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-surface border border-outline">
                <div className="font-bold text-navy">Formula — Execution Progress</div>
                <p className="text-on-surface-muted mt-1">
                  (Passed + Failed) / Total tests = {progress.passedCount + progress.failedCount} / {progress.totalTestCases} ({pctDisplay(progress.testExecutionProgressPct)})
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-surface border border-outline">
                <div className="font-bold text-navy">Formula — Test Pass Rate</div>
                <p className="text-on-surface-muted mt-1">
                  Passed / (Passed + Failed) = {progress.passedCount} / {progress.passedCount + progress.failedCount} ({pctDisplay(progress.testPassRatePct)})
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download CSV Report
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-navy cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </div>
      {edit && edit.projectId===activeProject.id && <ReviewDialog title={'givenText' in edit?'Edit Criterion':'Edit Test Case'}
        error={editError} busy={busy} action="Save changes" save={submitEdit} cancel={()=>setEdit(null)}>
        {'givenText' in edit ? <>
          <p>Changes require fresh approval and review of linked test results.</p>
          <label>Requirement<select name="reqId" required defaultValue={edit.reqId} className="block w-full bg-surface-subtle p-2">
            <option value="">Select a confirmed requirement</option>
            {confirmedReqs.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
          <Entry name="title" label="Criterion title" value={edit.title||edit.reqTitle} max={240}/>
          <Entry name="given" label="Given" value={edit.givenText} max={800}/>
          <Entry name="when" label="When" value={edit.whenText} max={800}/>
          <Entry name="then" label="Then" value={edit.thenText} max={800}/>
          <Entry name="explanation" label="Supporting explanation / assumptions" value={edit.assumptionsRequiringApproval} max={600} optional/>
        </>:<>
          <Entry name="pre" label="Preconditions" value={edit.preconditions} max={600} optional/>
          <Entry name="steps" label="Test steps (one per line)" value={edit.steps.join('\n')} max={8000}/>
          <Entry name="expected" label="Expected result" value={edit.expectedResult} max={800}/>
          <Entry name="notes" label="Reviewer notes" value={noteDrafts[edit.id]??edit.testerNotes} max={1000} optional/>
        </>}
      </ReviewDialog>}
    </WorkspaceLayout>
  );
}
