import assert from 'node:assert/strict'
import {randomUUID,randomBytes} from 'node:crypto'
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
import {prisma} from '../src/lib/db'
import {authPool,tokenHash} from '../src/lib/auth/store'
import {saveTask} from '../src/lib/jt-tasks'
const require=createRequire(process.cwd()+'/package.json')
const {chromium}=require('/opt/homebrew/lib/node_modules/agent-browser/node_modules/playwright-core')
async function main(){
 assert.equal(process.env.JT_ISOLATED_PROOF,'1');assert.ok(process.env.DATABASE_URL?.includes('/jt_task_test?host=/tmp/jt-tasks.'))
 const actor=randomUUID(),base=process.env.CRM_AUTH_ORIGIN!, out='../../audits/jt-calendar-40195'
 await mkdir(out,{recursive:true})
 await prisma.crmUser.create({data:{id:actor,email:'jt-proof@example.invalid',name:'Synthetic Philip',passwordHash:'not-a-login'}})
 const session=randomBytes(32).toString('hex');await prisma.crmSession.create({data:{tokenHash:tokenHash(session),userId:actor,expiresAt:new Date(Date.now()+86400000)}})
 const req={requestId:randomUUID(),title:'Confirm costume and wigs budget',notes:'Original checklist source',sourceLinks:['https://example.invalid/checklist']}
 const created=await saveTask(actor,req) as unknown as {id:string;version:number}
 const replay=await saveTask(actor,req);assert.deepEqual(replay,created);assert.equal(await prisma.jtTask.count(),1)
 await assert.rejects(saveTask(actor,{...req,title:'Changed request'}),/identifier/)
 const races=await Promise.allSettled([saveTask(actor,{requestId:randomUUID(),version:1,owner:'PHILIP'},created.id),saveTask(actor,{requestId:randomUUID(),version:1,owner:'JANICE'},created.id)])
 assert.equal(races.filter(r=>r.status==='fulfilled').length,1);assert.equal(races.filter(r=>r.status==='rejected').length,1)
 assert.equal(await prisma.jtTaskChange.count({where:{taskId:created.id}}),2)
 const before=await prisma.jtTask.findUniqueOrThrow({where:{id:created.id}})
 await assert.rejects(saveTask('missing-actor',{requestId:randomUUID(),version:before.version,title:'No actor'},created.id),/account/)
 assert.equal((await prisma.jtTask.findUniqueOrThrow({where:{id:created.id}})).title,req.title)
 await assert.rejects(prisma.jtTaskChange.updateMany({data:{actorLabel:'Forged'}}),/append-only/)
 const parent=await saveTask(actor,{requestId:randomUUID(),title:'Confirm all designer agreements, payment dates and outstanding signatures',sourceKey:'proof-parent'}) as unknown as {id:string}
 await saveTask(actor,{requestId:randomUUID(),title:'Nilou agreement',parentId:parent.id,sourceKey:'proof-nilou'})
 await assert.rejects(saveTask(actor,{requestId:randomUUID(),title:'Duplicate',sourceKey:'proof-nilou'}),/already exists/)
 const machine=randomBytes(32).toString('hex'),token=`mcrm_${machine}`
 await prisma.crmMachineIdentity.create({data:{id:randomUUID(),name:'Synthetic Mildred',tokenHash:tokenHash(token),scopes:['tasks:read','tasks:write'],expiresAt:new Date(Date.now()+86400000)}})
 const headers={'x-crm-machine-token':token,'Content-Type':'application/json'}
 assert.equal((await fetch(base+'/api/jt-tasks')).status,401)
 assert.equal((await fetch(base+'/api/jt-tasks',{headers})).status,200)
 assert.equal((await fetch(base+'/api/contacts',{headers})).status,403)
 assert.equal((await fetch(base+'/api/campaigns',{method:'POST',headers,body:'{}'})).status,403)
 assert.equal((await fetch(base+'/api/jt-tasks',{method:'POST',headers:{...headers,origin:base},body:'{}'})).status,403)
 assert.equal((await fetch(base+'/api/jt-tasks',{method:'POST',headers,body:'{invalid'})).status,400)
 const body={requestId:randomUUID(),title:'Weekly settlement review',owner:'MILDRED',dueDate:'2026-11-01',latestUpdate:'Awaiting the statement'}
 const response=await fetch(base+'/api/jt-tasks',{method:'POST',headers,body:JSON.stringify(body)});assert.equal(response.status,201);const machineTask=await response.json()
 const detail=await(await fetch(base+`/api/jt-tasks/${machineTask.id}`,{headers})).json();assert.equal(detail.history[0].actorLabel,'Synthetic Mildred')
 const replayResponse=await fetch(base+'/api/jt-tasks',{method:'POST',headers,body:JSON.stringify(body)});assert.equal((await replayResponse.json()).id,machineTask.id)
 const roToken=`mcrm_${randomBytes(32).toString('hex')}`;await prisma.crmMachineIdentity.create({data:{id:randomUUID(),name:'Synthetic Read Only',tokenHash:tokenHash(roToken),scopes:['tasks:read'],expiresAt:new Date(Date.now()+86400000)}})
 assert.equal((await fetch(base+'/api/jt-tasks',{method:'POST',headers:{'x-crm-machine-token':roToken,'Content-Type':'application/json'},body:JSON.stringify({...body,requestId:randomUUID()})})).status,403)
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const context=await browser.newContext();await context.addCookies([{name:'crm-local-session',value:session,url:base}]);const page=await context.newPage();const errors:string[]=[];page.on('pageerror',(e:Error)=>errors.push(e.message))
  for(const width of [1440,390,320]){await page.setViewportSize({width,height:1000});await page.goto(base+'/jt-to-do');await page.getByRole('heading',{name:'JT To Do',exact:true}).waitFor();await page.getByLabel('Title: Confirm costume and wigs budget',{exact:true}).waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);await page.screenshot({path:`${out}/tasks-${width}.png`,fullPage:true});await page.getByLabel('Title: Confirm all designer agreements, payment dates and outstanding signatures',{exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/long-task-${width}.png`,fullPage:true});assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('.jt-workspace,.jt-row,.workspace-main')).every(e=>e.scrollWidth<=e.clientWidth)),`container overflow ${width}`)}
  await page.getByLabel('Add a task',{exact:true}).fill('Book fitting appointment');await page.getByRole('button',{name:'Add task',exact:true}).click();await page.getByLabel('Title: Book fitting appointment',{exact:true}).waitFor()
  await page.getByLabel('Owner: Book fitting appointment',{exact:true}).selectOption('JANICE');await page.getByRole('status').filter({hasText:'Saved'}).waitFor()
  await page.getByLabel('Status: Book fitting appointment',{exact:true}).selectOption('IN_PROGRESS');await page.getByRole('status').filter({hasText:'Saved'}).waitFor()
  const row=page.locator('article').filter({has:page.getByLabel('Title: Book fitting appointment',{exact:true})});await row.getByRole('button',{name:'Notes & history'}).click();await page.getByRole('dialog').waitFor()
  await page.getByLabel('Notes',{exact:true}).fill('Janice is arranging a time.');await page.getByLabel('Latest update',{exact:true}).fill('Waiting for availability');await page.getByRole('button',{name:'Save changes'}).click();await page.getByRole('dialog').waitFor({state:'hidden'})
  await page.reload();assert.equal(await page.getByLabel('Latest update: Book fitting appointment',{exact:true}).inputValue(),'Waiting for availability')
  await page.getByLabel('Status: Book fitting appointment',{exact:true}).selectOption('DONE');await page.getByLabel('Title: Book fitting appointment',{exact:true}).waitFor({state:'hidden'})
  await page.locator('.jt-filters').getByLabel('Filter status',{exact:true}).selectOption('DONE');await page.getByLabel('Status: Book fitting appointment',{exact:true}).selectOption('TODO');await page.locator('.jt-filters').getByLabel('Filter status',{exact:true}).selectOption('open')
  await page.locator('article').filter({has:page.getByLabel('Title: Book fitting appointment',{exact:true})}).getByRole('button',{name:'Notes & history'}).click()
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`${out}/details-320.png`,fullPage:true})
  await page.getByRole('button',{name:'Archive task',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});await page.getByLabel('Title: Book fitting appointment',{exact:true}).waitFor({state:'hidden'})
  await page.locator('.jt-filters').getByLabel('Filter view',{exact:true}).selectOption('archived');await page.locator('article').filter({has:page.getByLabel('Title: Book fitting appointment',{exact:true})}).getByRole('button',{name:'Notes & history'}).click();await page.getByRole('button',{name:'Restore task',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'})
  await page.locator('.jt-filters').getByLabel('Filter view',{exact:true}).selectOption('active');await page.getByLabel('Title: Book fitting appointment',{exact:true}).waitFor()
  // Two stale browser views: second save is rejected without clobbering first.
  const second=await context.newPage();await second.goto(base+'/jt-to-do');await second.getByLabel('Title: Book fitting appointment',{exact:true}).waitFor()
  await page.getByLabel('Owner: Book fitting appointment',{exact:true}).selectOption('PHILIP');await page.getByRole('status').filter({hasText:'Saved'}).waitFor();await second.getByLabel('Owner: Book fitting appointment',{exact:true}).selectOption('MILDRED');await second.getByRole('alert').filter({hasText:'Someone changed this task'}).waitFor();await second.getByRole('button',{name:'Reload list'}).click();await second.waitForFunction(()=>document.querySelector<HTMLSelectElement>('[aria-label="Owner: Book fitting appointment"]')?.value==='PHILIP');assert.equal(await second.getByLabel('Owner: Book fitting appointment',{exact:true}).inputValue(),'PHILIP')
  // A failed inline save retains text across refresh until explicitly discarded.
  await page.route('**/api/jt-tasks/*',async(route: {request:()=>{method:()=>string};abort:()=>Promise<void>;continue:()=>Promise<void>})=>{if(route.request().method()==='PATCH')await route.abort();else await route.continue()})
  const updateField=page.getByLabel('Latest update: Book fitting appointment',{exact:true});await updateField.fill('Preserve this unsaved update');await updateField.press('Enter');await page.locator('.jt-error').waitFor();await page.getByRole('button',{name:'Reload list'}).click();await page.getByRole('status').filter({hasText:'Loading'}).waitFor({state:'hidden'});assert.equal(await updateField.inputValue(),'Preserve this unsaved update');await page.getByRole('button',{name:'Discard my text & reload'}).click();await page.unroute('**/api/jt-tasks/*');await page.getByRole('status').filter({hasText:'Loading'}).waitFor({state:'hidden'});assert.equal(await updateField.inputValue(),'Waiting for availability')
  assert.deepEqual(errors,[]);await second.close();await context.close()
  const calendarErrors:string[]=[];const calendarContext=await browser.newContext({timezoneId:'Pacific/Honolulu'});await calendarContext.addCookies([{name:'crm-local-session',value:session,url:base}]);const cal=await calendarContext.newPage();cal.on('pageerror',(e:Error)=>calendarErrors.push(e.message))
  const schedule={requestId:randomUUID(),title:'Synthetic rehearsal period',calendarCategory:'PRODUCTION',scheduleStart:'2027-02-28',scheduleEnd:'2027-03-03',scheduleTime:'10:00',scheduleState:'CONFIRMED',owner:'JANICE',dueDate:'2027-02-26'}
  const scheduled=await saveTask(actor,schedule) as unknown as {id:string;version:number};assert.deepEqual(await saveTask(actor,schedule),scheduled)
  for(const changes of [{scheduleEnd:'2027-02-27'},{scheduleStart:null},{scheduleTime:'25:00'},{scheduleStart:'2027-03-14',scheduleEnd:null,scheduleTime:'02:30'},{scheduleStart:'2027-11-07',scheduleEnd:null,scheduleTime:'01:30'},{calendarCategory:'guess'},{scheduleStart:'2027-02-30'}]){await assert.rejects(saveTask(actor,{requestId:randomUUID(),version:1,...changes},scheduled.id))}
  assert.equal((await prisma.jtTask.findUniqueOrThrow({where:{id:scheduled.id}})).version,1)
  await saveTask(actor,{requestId:randomUUID(),title:'Synthetic press announcement',calendarCategory:'COMMUNICATIONS',scheduleStart:'2027-03-05'})
  await saveTask(actor,{requestId:randomUUID(),title:'Synthetic undecided campaign',calendarCategory:'COMMUNICATIONS'})
  const authDenied=await fetch(base+'/jt-calendar',{redirect:'manual'});assert.ok([307,302].includes(authDenied.status))
  await cal.goto(base+'/jt-calendar');await cal.getByRole('heading',{name:'Production & communications'}).waitFor();await cal.getByLabel('Calendar month').fill('2027-03');await cal.locator('.cal-entry').filter({hasText:'Synthetic rehearsal period'}).first().waitFor();assert.equal(await cal.locator('.cal-entry').filter({hasText:'Synthetic rehearsal period'}).count(),3)
  await cal.getByRole('button',{name:'Agenda',exact:true}).click();assert.equal(await cal.locator('.cal-entry').filter({hasText:'Synthetic rehearsal period'}).count(),1)
  assert.ok((await cal.locator('.cal-entry').filter({hasText:'Synthetic rehearsal period'}).innerText()).includes('10:00'));assert.ok((await cal.locator('.cal-entry').filter({hasText:'Synthetic rehearsal period'}).innerText()).includes('Feb 28, 2027'))
  await cal.getByLabel('Category',{exact:true}).selectOption('COMMUNICATIONS');assert.equal(await cal.locator('.cal-entry').filter({hasText:'Synthetic rehearsal period'}).count(),0);await cal.getByText('Synthetic undecided campaign',{exact:true}).click();await cal.getByLabel('Event start',{exact:true}).fill('2027-03-07');await cal.getByLabel('Start time (Toronto)',{exact:true}).fill('18:30');await cal.getByRole('button',{name:'Save schedule',exact:true}).click();await cal.getByRole('dialog').waitFor({state:'hidden'});await cal.reload();await cal.getByLabel('Calendar month').fill('2027-03');await cal.getByRole('button',{name:'Agenda',exact:true}).click();await cal.locator('.cal-entry').filter({hasText:'Synthetic undecided campaign'}).waitFor();assert.ok((await cal.locator('.cal-entry').filter({hasText:'Synthetic undecided campaign'}).innerText()).includes('18:30'))
  const persisted=await prisma.jtTask.findFirstOrThrow({where:{title:'Synthetic undecided campaign'}});assert.equal(persisted.scheduleStart,'2027-03-07');assert.equal(persisted.scheduleState,'PLANNED');assert.equal(await prisma.jtTaskChange.count({where:{taskId:persisted.id}}),2)
  await cal.getByRole('button',{name:'Add event or task',exact:true}).click();await cal.getByLabel('Title',{exact:true}).fill('Synthetic opening publicity');await cal.getByLabel('Calendar category',{exact:true}).selectOption('COMMUNICATIONS');await cal.getByLabel('Event start',{exact:true}).fill('2027-03-14');await cal.getByLabel('Deadline (optional)',{exact:true}).fill('2027-03-12');await cal.getByLabel('Task owner',{exact:true}).selectOption('JANICE');await cal.getByRole('button',{name:'Save schedule',exact:true}).click();await cal.getByRole('dialog').waitFor({state:'hidden'});assert.equal(await cal.locator('.cal-entry').filter({hasText:'Synthetic opening publicity'}).count(),2)
  // Lost response after a committed save: retry the same request, without duplicate history.
  await cal.locator('.cal-entry').filter({hasText:'Synthetic press announcement'}).first().click();await cal.getByLabel('Latest update',{exact:true}).fill('Synthetic retry proof');
  await cal.route('**/api/jt-tasks/*',async(route:{request:()=>{method:()=>string};fetch:()=>Promise<unknown>;abort:()=>Promise<void>;continue:()=>Promise<void>})=>{if(route.request().method()==='PATCH'){await route.fetch();await route.abort()}else await route.continue()});
  await cal.getByRole('button',{name:'Save schedule',exact:true}).click();await cal.getByRole('dialog').getByRole('alert').waitFor();assert.equal(await cal.getByLabel('Latest update',{exact:true}).inputValue(),'Synthetic retry proof');await cal.unroute('**/api/jt-tasks/*');await cal.getByRole('button',{name:'Save schedule',exact:true}).click();await cal.getByRole('dialog').waitFor({state:'hidden'});const retryTask=await prisma.jtTask.findFirstOrThrow({where:{title:'Synthetic press announcement'}});assert.equal(retryTask.version,2);assert.equal(await prisma.jtTaskChange.count({where:{taskId:retryTask.id}}),2)
  // Calendar and task list share one record and reject a stale calendar edit.
  const event=await prisma.jtTask.findFirstOrThrow({where:{title:'Synthetic opening publicity'}});await cal.locator('.cal-entry').filter({hasText:'Synthetic opening publicity'}).first().click();await cal.getByLabel('Latest update',{exact:true}).fill('Keep unsaved calendar text');await saveTask(actor,{requestId:randomUUID(),version:event.version,owner:'PHILIP'},event.id);await cal.getByRole('button',{name:'Save schedule',exact:true}).click();await cal.getByRole('alert').filter({hasText:'Someone changed this task'}).waitFor();assert.equal(await cal.getByLabel('Latest update',{exact:true}).inputValue(),'Keep unsaved calendar text');await cal.getByRole('button',{name:'Discard edits & load latest'}).click();await cal.waitForFunction(()=>document.querySelector<HTMLSelectElement>('[aria-label="Task owner"]')?.value==='PHILIP');assert.equal(await cal.getByLabel('Task owner',{exact:true}).inputValue(),'PHILIP');await cal.getByRole('button',{name:'Close',exact:true}).click()
  await cal.goto(base+'/jt-to-do');await cal.getByLabel('Owner: Synthetic opening publicity',{exact:true}).waitFor();assert.equal(await cal.getByLabel('Owner: Synthetic opening publicity',{exact:true}).inputValue(),'PHILIP');assert.equal(await cal.getByLabel('Due: Synthetic opening publicity',{exact:true}).inputValue(),'2027-03-12')
  await cal.goto(base+'/jt-calendar');await cal.getByLabel('Calendar month').fill('2027-03');await cal.getByRole('button',{name:'Agenda',exact:true}).click();await cal.locator('.cal-entry').first().waitFor()
  for(const width of [1440,390,320]){await cal.setViewportSize({width,height:1000});for(const name of ['Agenda','Month']){await cal.getByRole('button',{name,exact:true}).click();assert.ok(await cal.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`calendar overflow ${width}`);assert.ok(await cal.evaluate(()=>Array.from(document.querySelectorAll('.cal-workspace,.cal-day,.cal-entry')).every(e=>e.scrollWidth<=e.clientWidth)),`calendar child overflow ${width}`);await cal.evaluate(()=>document.getElementById('main-content')?.scrollTo(0,0));await cal.screenshot({path:`${out}/calendar-${name.toLowerCase()}-${width}.png`,fullPage:true})}}
  await cal.getByRole('button',{name:'Add event or task',exact:true}).click();assert.ok(await cal.evaluate(()=>document.querySelector('dialog')!.scrollWidth<=document.querySelector('dialog')!.clientWidth));await cal.screenshot({path:`${out}/calendar-dialog-320.png`,fullPage:true});await cal.getByRole('button',{name:'Close',exact:true}).click();await cal.getByLabel('Calendar month').fill('2028-01');await cal.getByRole('heading',{name:'No dated items this month'}).waitFor();await cal.screenshot({path:`${out}/calendar-empty-320.png`,fullPage:true});assert.deepEqual(calendarErrors,[]);await calendarContext.close()

 }finally{await browser.close()}
 console.log('PASS: calendar schedule CRUD, Toronto date/time and DST validation, cross-month ranges, categories, undated items, anonymous rejection, real authenticated calendar browser workflows, task persistence, atomic history, idempotency, concurrent stale writes, source imports, auth scopes, browser workflow and responsive overflow.')
 await prisma.$disconnect();await authPool.end()
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
