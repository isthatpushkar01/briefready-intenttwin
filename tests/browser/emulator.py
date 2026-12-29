from playwright.sync_api import sync_playwright
import sys
w=sync_playwright().start()
b=w.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
p=b.new_page(ignore_https_errors=True,reduced_motion="reduce")
p.set_default_timeout(11000)
p.on("pageerror",lambda e: print('ERROR',str(e)[:160]))
p.on("console",lambda e: print('console',e.text[:230]) if e.type=="error" else None)
p.on('response',lambda r:print(r.status,r.url.split('?')[0][:90]) if '/api/' in r.url or r.status>=400 else None)
def read():
 p.wait_for_timeout(1200);print(p.url,p.locator("body").inner_text()[:950])
def click(t):p.get_by_text(t,exact=True).first.click()
# Run only against the isolated demo-briefready Auth and Firestore emulators.
url='http://127.0.0.1:3000/'
p.goto(url)
assert p.evaluate("(async()=> (await import('/src/lib/firebase.ts')).auth.app.options.projectId)()")=='demo-briefready'
# Marketing anchors and the protected workspace once shared the same hash.
for width in [1280,390]:
 p.set_viewport_size({"width":width,"height":840})
 if width==390: p.get_by_role("button",name="Open menu").click()
 p.get_by_role("link",name="IntentTwin",exact=True).click()
 p.wait_for_timeout(900)
 assert p.url==url and p.evaluate("document.activeElement.id==='intenttwin-preview' && scrollY>0")
 assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
 p.evaluate("window.scrollTo({top:0,behavior:'instant'})")
p.goto(url+'#/login')
p.get_by_role('button',name='Try Demo Workspace').wait_for()
assert p.get_by_text('No email or password required.',exact=False).is_visible()
p.set_viewport_size({"width":1280,"height":720})
p.goto(url)
print("PUBLIC PREVIEW / PHONE WIDTH / LOGIN DEMO OK")
import time
def slow(route):
 if route.request.method=='POST':time.sleep(1)
 route.continue_()
p.route('**:9099/**',lambda route:route.abort())
click("Try BriefReady")
p.get_by_role("alert").first.wait_for(timeout=25000)
assert "network" in p.get_by_role('alert').first.inner_text().lower() and p.url==url
p.unroute_all()
print('INTERRUPTED AUTH STAYS ON LANDING OK')
p.route('**:9099/**',slow)
p.get_by_text("Try BriefReady",exact=True).first.dblclick()
p.get_by_text("Appointment booking",exact=True).first.wait_for(timeout=20000)
print("DEMO OK")
print(p.evaluate("""async()=>{
 const {auth,db}=await import('/src/lib/firebase.ts');
 if(auth.app.options.projectId!=='demo-briefready')throw Error('Emulators only');
 const f=await import('/src/lib/firestoreRepo.ts'),r=await import('/src/lib/round3Repo.ts');
 const g=await import('/src/lib/dependencyGraph.ts');
 const uid=auth.currentUser.uid;
 const req=(title,classification)=>({title,classification,quote:classification==='confirmed'?title:'',category:'Features',evidenceContext:'',explanation:'',needsReview:false});
 const pid=await f.createFullProject(uid,'QA',{name:'Isolated QA',senderName:'Tester',type:'Appointment Booking',clientMessage:'Appointment booking',status:'In Review',
   requirements:[req('Appointment booking','confirmed'),req('Booking confirmation approval rule','missing'),req('Payment gateway','missing')],
   clarifications:[],scenarios:[{category:'Booking',quote:'Appointment booking',question:'When is a booking confirmed?',options:[{id:'a',label:'Instant'},{id:'b',label:'After review'}]}],briefSections:[{id:'first',title:'Booking',body:'Appointment booking',evidence:'Appointment booking',provenance:'confirmed'}],isDemo:true});
 const load=async()=> (await f.fetchUserProjects(uid)).find(x=>x.id===pid);
 const base=(await load()).requirements;
 const fields={projectId:pid,ownerId:uid,reqId:base[0].id,reqTitle:base[0].title,source:'user',needsReview:false};
 const criterionId=await r.saveAcceptanceCriterion({...fields,givenText:'Open',whenText:'Book',thenText:'Reserved',evidenceQuote:'Appointment booking',approvalStatus:'approved',verificationStatus:'verified',assumptionsRequiringApproval:''});
 await r.saveTestCase({...fields,criterionId,title:'Booking',preconditions:'Open',steps:['Click'],expectedResult:'Reserved',actualResult:'Reserved',priority:'high',testType:'positive',status:'Passed',testerNotes:'Original result'});
 const graph=g.buildDeterministicDependencyGraph({projectId:pid,ownerId:uid,projectName:'QA',requirements:base});
 await r.saveDependencyGraph(pid,uid,graph.nodes,graph.edges);
 const saved=await r.fetchDependencyGraph(pid);
 if(saved.nodes.length!==graph.nodes.length||saved.edges.length!==graph.edges.length)throw Error('Partial graph');
 const approve={projectId:pid,ownerId:uid,authorUid:uid,authorName:'QA',expectedBaseVersion:1,base,label:'QA',changeSummary:'Add gallery',approvedRequirements:[...base,{...req('Gallery','confirmed'),id:'gallery'}],unresolvedDecisions:[],acceptedChanges:[],rejectedChanges:[],impactedReqIds:['gallery']};
 const attempts=await Promise.allSettled([r.commitApprovedProjectVersion(approve),r.commitApprovedProjectVersion(approve)]);
 if(attempts.filter(x=>x.status==='fulfilled').length!==1)throw Error(String(attempts.map(a=>a.reason)));
 const versions=await r.fetchProjectVersions(pid);
 if(versions.length!==2||(await load()).requirements.length!==4)throw Error('Version mismatch');
 let protectedVersion=false;
 try {await f.deleteProjectTree(pid)} catch (e) {protectedVersion=String(e).includes('Version history protects')}
 if(!protectedVersion||(await load()).requirements.length!==4)throw Error('Protected project deletion guard');
 await r.commitApprovedProjectVersion({...approve,expectedBaseVersion:2,base:(await load()).requirements,approvedRequirements:versions[1].approvedRequirements,restoredFromVersion:1});
 if((await load()).requirements.length!==3||(await r.fetchProjectVersions(pid)).length!==3)throw Error('Restore mismatch');
 const c=(await r.fetchAcceptanceCriteria(pid))[0];
 await r.saveAcceptanceCriterion({...c,approvalStatus:'approved',needsReview:false});
 const t=(await r.fetchTestCases(pid))[0];
 await r.saveTestCase({...t,status:'Passed',needsReview:false});
 return 'GRAPH / CONCURRENT APPROVAL / RESTORE OK';
}"""))
p.goto(url+'#acceptance-testing');p.reload();read()
click('Edit Criterion')
p.locator('textarea[name=title]').fill('QA criterion')
click('Save changes');p.wait_for_timeout(1200)
if p.locator('dialog').count():print(p.locator('dialog').inner_text())
p.get_by_text('QA criterion',exact=True).first.wait_for()
print(p.evaluate("""async()=>{
 const {auth}=await import('/src/lib/firebase.ts'), f=await import('/src/lib/firestoreRepo.ts'),r=await import('/src/lib/round3Repo.ts');
 const pid=(await f.fetchUserProjects(auth.currentUser.uid))[0].id;
 const c=(await r.fetchAcceptanceCriteria(pid))[0], t=(await r.fetchTestCases(pid))[0];
 if(c.approvalStatus!=='proposed'||t.status!=='Needs Review'||t.actualResult!=='Reserved')throw Error('Review failed');
 return 'REAPPROVAL / TEST REVIEW OK'
}"""))
click('Approve');p.wait_for_timeout(700)
click('Tests (1)');click('Edit Test Case');p.locator('textarea[name=steps]').fill('Select a slot');click('Save changes');p.wait_for_timeout(900);p.get_by_role('button',name='Passed',exact=True).click();p.wait_for_timeout(800);assert p.evaluate('''async()=>{const {auth}=await import('/src/lib/firebase.ts'),f=await import('/src/lib/firestoreRepo.ts'), r=await import('/src/lib/round3Repo.ts');
const pid=(await f.fetchUserProjects(auth.currentUser.uid))[0].id;
const tc=(await r.fetchTestCases(pid))[0];return tc.steps[0]==='Select a slot'&&tc.status==='Passed'&&(await r.fetchAcceptanceCriteria(pid))[0].approvalStatus==='approved'}''')
print('TEST EDIT AND STATUS OK')
print(p.locator('body').inner_text()[-850:])
p.goto(url+'#dependency-map');p.reload();p.wait_for_timeout(1600)
print(p.locator('body').inner_text()[-850:])
p.locator('.react-flow__node:visible').first.wait_for()
assert p.locator('.react-flow__node:visible').count()==4
click('List')
click('Payment gateway');click('Resolve Decision')
p.locator('dialog textarea').fill('   ');click('Review answer');p.locator('dialog [role=alert]').wait_for()
p.locator('dialog textarea').fill('Razorpay');click('Review answer');click('Confirm decision');p.wait_for_timeout(1000)
if p.locator('dialog').count():print(p.locator('dialog').inner_text())
p.reload();p.wait_for_timeout(1400)
print(p.evaluate("""async()=>{
 const {auth}=await import('/src/lib/firebase.ts'),f=await import('/src/lib/firestoreRepo.ts'),r=await import('/src/lib/round3Repo.ts');
 const project=(await f.fetchUserProjects(auth.currentUser.uid))[0];
 if(project.clientMessage!=='Appointment booking'||!project.briefSections.some(s=>s.body.includes('Razorpay'))||
 !project.clarifications.some(q=>q.answer==='Razorpay')||!(await r.fetchDependencyGraph(project.id)).nodes.some(n=>n.status==='confirmed'&&n.quote==='Razorpay'))throw Error('Decision persistence failed');
 return 'ANSWER / BRIEF / GRAPH AFTER REFRESH OK'
}"""))
p.goto(url+'#intenttwin');click('Judge Simulation')
p.get_by_role('button',name='Instant',exact=True).first.click()
p.get_by_role('button',name='After review',exact=True).last.click()
p.get_by_text('Simulated Conflict Detected',exact=False).first.wait_for()
print('INTENTTWIN SIMULATION OK')
click('Exit Simulation')
click('Instant')
p.wait_for_timeout(900)
assert p.evaluate('''async()=>{const {auth}=await import('/src/lib/firebase.ts'),f=await import('/src/lib/firestoreRepo.ts');return (await f.fetchUserProjects(auth.currentUser.uid))[0].scenarios[0].devSubmitted}''')
print('SEALED DEVELOPER RESPONSE OK')
p.context.grant_permissions(['clipboard-read','clipboard-write'])
click('Invite Stakeholder')
p.get_by_role('button',name='Create Invite Link',exact=True).dblclick()
copy_link=p.get_by_role('button',name='Copy Link',exact=True)
copy_link.first.wait_for()
p.wait_for_timeout(700)
assert copy_link.count()==1
copy_link.click()
p.wait_for_timeout(300)
private_url=p.evaluate('navigator.clipboard.readText()')
assert private_url.startswith(url+'#/invite?token=')
invite=p.evaluate("""async token=>{
 const {auth}=await import('/src/lib/firebase.ts'),f=await import('/src/lib/firestoreRepo.ts');
 const project=(await f.fetchUserProjects(auth.currentUser.uid))[0];
 const list=await f.fetchOwnerInvitations(auth.currentUser.uid,project.id);
 if(list.length!==1||list[0].token!==token)throw Error('Expected one matching invite');
 return {token,projectId:project.id};
}""",private_url.split('token=')[1])
print('INVITE DOUBLE CLICK / COPY / ONE SAVED ROW OK')
client=b.new_page(ignore_https_errors=True,reduced_motion="reduce")
client.goto(url)
client.get_by_text('Try BriefReady',exact=True).first.click()
client.get_by_text('Appointment booking',exact=True).first.wait_for(timeout=20000)
print(client.evaluate('''async inv=>{
 const {auth}=await import('/src/lib/firebase.ts'),f=await import('/src/lib/firestoreRepo.ts');
 const uid=auth.currentUser.uid;
 if((await f.fetchUserProjects(uid)).length)throw Error('Demo isolation failed');
 await f.acceptInvitation(await f.getInvitationByToken(inv.token),uid,'QA Client');
 const before=(await f.fetchUserProjects(uid))[0].scenarios[0];
 if(before.devAnswer||before.revealed)throw Error('Response exposed');
 await f.submitBlindResponse(inv.projectId,before.id,'client',uid,'b','',true);
 const after=(await f.fetchUserProjects(uid))[0].scenarios[0];
 if(!after.revealed||after.clientAnswer!=='b'||after.devAnswer!=='a')throw Error('Reveal failed');
 return 'ISOLATION / INVITE / SEALED REVEAL OK';
}''',invite))
client.close()
p.context.grant_permissions(['clipboard-read','clipboard-write'])
p.goto(url+'#brief');p.wait_for_timeout(1500)
p.locator('textarea[aria-label="Edit Booking"]').fill('QA booking verified')
p.wait_for_timeout(2500);p.reload()
p.locator('textarea[aria-label="Edit Booking"]').wait_for()
assert p.locator('textarea[aria-label="Edit Booking"]').input_value()=='QA booking verified'
brief_url=p.url
p.emulate_media(reduced_motion='reduce')
p.get_by_role('navigation',name='Document Outline').get_by_role('button').first.press('Enter')
p.wait_for_timeout(250)
assert p.url==brief_url and p.evaluate("document.activeElement.id.startsWith('brief-section-')")
assert p.locator('article').is_visible()
print('OUTLINE KEYBOARD / ROUTE OK')
click('Copy All');p.wait_for_timeout(400)
assert 'QA booking verified' in p.evaluate('navigator.clipboard.readText()')
with p.expect_download() as dl: click('Export .txt')
assert 'QA booking verified' in dl.value.path().read_text()
print('BRIEF EDIT / REFRESH / COPY / TXT OK')
p.goto(url+'#scope-intelligence')
p.get_by_placeholder("Paste the client's follow-up",exact=False).fill('Add a contact form to the website.')
click('Compare Requirements');click('Accept All Changes');click('Save Draft');p.wait_for_timeout(900)
p.get_by_role('button',name='Create New Version',exact=False).click()
click('Confirm v4');p.wait_for_timeout(1400)
print(p.locator('body').inner_text()[-480:])
assert p.evaluate('''async()=>{const {auth}=await import('/src/lib/firebase.ts'),f=await import('/src/lib/firestoreRepo.ts');return (await f.fetchUserProjects(auth.currentUser.uid))[0].currentVersion}''')==4
print('SCOPE END TO END OK')
p.goto(url+'#brief')
p.get_by_text('Current scope · v4',exact=True).wait_for()
click('Copy All');p.wait_for_timeout(400)
copied=p.evaluate('navigator.clipboard.readText()')
with p.expect_download() as dl: click('Export .txt')
assert copied==dl.value.path().read_text()
assert 'Current scope · v4' in copied and 'contact form' in copied.lower() and 'QA booking verified' in copied
click('Print Preview')
assert 'contact form' in p.locator('article').inner_text().lower()
p.goto(url+'#dependency-map')
p.get_by_text('This saved map differs',exact=False).wait_for()
print('UPDATED SCOPE / EXPORT / STALE MAP OK')
print(p.evaluate("""async()=>{
 const {auth}=await import('/src/lib/firebase.ts');
 const f=await import('/src/lib/firestoreRepo.ts'),r=await import('/src/lib/round3Repo.ts');
 const project=(await f.fetchUserProjects(auth.currentUser.uid))[0];
 const pid=project.id, version=project.currentVersion;
 const [original]=await r.fetchAcceptanceCriteria(pid);
 const [tc]=await r.fetchTestCases(pid);
 const make=(row,patch)=>{
   const {id,createdAt,updatedAt,...data}=row;
   return {...data,...patch,source:'ai',needsReview:false};
 };
 const rows=Array.from({length:40},(_,i)=>make(original,{thenText:'Outcome '+i}));
 const before=(await r.fetchAcceptanceCriteria(pid)).length;
 const invalid=await Promise.allSettled([
   r.saveProposals([],rows,version-1),
   r.saveProposals([],[rows[0],{...rows[1],givenText:''}],version)
 ]);
 if(!invalid.every(x=>x.status==='rejected')||(await r.fetchAcceptanceCriteria(pid)).length!==before)
   throw Error('Scope or atomicity check failed');
 const n=await r.saveProposals([],rows,version);
 const saved=await r.fetchAcceptanceCriteria(pid);
 if(n!==40||saved.length!==before+40||saved.some(c=>c.thenText.startsWith('Outcome ')&&c.approvalStatus!=='proposed'))
   throw Error('Generated criteria not saved');
 const tests=Array.from({length:30},(_,i)=>make(tc,{title:'Scenario '+i}));
 const sizes=await Promise.all([r.saveProposals([],tests,version),r.saveProposals([],[tests[0],tests[0]],version)]);
 const after=(await r.fetchTestCases(pid)).filter(t=>t.title.startsWith('Scenario '));
 if(sizes[0]+sizes[1]!==30||after.length!==30||after.some(t=>t.status!=='Not Run'||t.actualResult||t.testerNotes))
   throw Error('Concurrent generation check failed');
 return 'ATOMIC SAVE / VERSION / 40 CRITERIA / 30 TESTS / CONCURRENT RETRY OK';
}"""))
b.close();w.stop()
