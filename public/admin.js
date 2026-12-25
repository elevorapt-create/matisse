const $=s=>document.querySelector(s);let data=null;
function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
async function api(path,method='GET',body){const r=await fetch('/api/admin/'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const b=await r.json();if(!r.ok){if(r.status===401){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#leads').replaceChildren();clearInbox();$('#crm').hidden=true;$('#login').hidden=false;}throw new Error(b.error||'Não foi possível concluir.');}return b;}
let revision=0;
async function load(){const current=++revision;try{const next=await api('leads');if(current!==revision)return;checkArrivals(next);data=next;$('#login').hidden=true;$('#crm').hidden=false;$('#crm-status').textContent='';renderStats();showView();}catch(e){$('#login-status').textContent=sessionStorage.getItem('changed')?'Senha alterada. Entre com a nova senha.':e.message;sessionStorage.removeItem('changed');$('#crm-status').textContent=e.message;}}
$('#login-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{await api('login','POST',{password:$('#password').value});$('#password').value='';await load();}catch(error){$('#login-status').textContent=error.message;}finally{button.disabled=false;}};
$('#logout').onclick=async()=>{try{await api('logout','POST',{});revision++;data=null;$('#groups').replaceChildren();$('#stats').replaceChildren();$('#leads').replaceChildren();clearInbox();$('#crm').hidden=true;$('#login').hidden=false;$('#login-status').textContent='Sessão terminada.';}catch(e){$('#crm-status').textContent=e.message;}};
function renderStats(){
 drawOverview();
 const selected=$('#status-filter').value;$('#status-filter').replaceChildren(new Option('Todos os estados',''));for(const s of data.statuses)$('#status-filter').add(new Option(s,s));$('#status-filter').value=selected;
}
let dragged=null, saving=false;
async function move(lead,status){
 if(saving||!lead||lead.status===status||!data.statuses.includes(status))return;
 if(status==='Marcação confirmada'&&!lead.appointment_at){openSlot(lead,true);return;}
 saving=true;
 $('#leads').inert=true;
 $('#crm-status').textContent='A guardar…';
 try{
  await api('leads/'+lead.id,'PATCH',{status,updated_at:lead.updated_at});
  await load();
  if(!$('#crm-status').textContent)$('#crm-status').textContent='Pedido movido para '+status+'.';
 }catch(error){
  if(!$('#crm').hidden)await load();
  $('#crm-status').textContent=error.message;
 }finally{
  saving=false;
  $('#leads').inert=false;
 }
}
function render(){
 const query=$('#search').value.trim().toLocaleLowerCase('pt-PT'),status=$('#status-filter').value;
 const rows=data.leads.filter(l=>(!status||l.status===status)&&[l.name,l.email,l.phone,l.service].join(' ').toLocaleLowerCase('pt-PT').includes(query));
 const board=$('#leads');
 const list=location.hash==='#leads-lista';
 board.classList.toggle('directory',list);
 board.setAttribute('aria-label',list?'Lista de leads':'Pipeline de contactos');
 const scroll=board.scrollLeft;
 board.replaceChildren();
 $('#lead-count').textContent=rows.length+(rows.length===1?' pedido':' pedidos')+(data.total>data.leads.length?' · Apenas os '+data.limit+' mais recentes no quadro':'')+(list?'':' · Arraste um cartão ou escolha a etapa no menu.');
 if(list){
  for(const lead of rows){
   const card=makeCard(lead);
   card.draggable=false;
   board.append(card);
  }
  if(!rows.length)board.append(el('p','Nenhum contacto encontrado.','empty'));
  return;
 }
 for(const [index,stage] of data.statuses.entries()){
  if(status&&status!==stage)continue;
  const lane=el('section',undefined,'lane stage-'+index);
  const items=rows.filter(l=>l.status===stage);
  const heading=el('h2',stage);
  heading.append(el('span',items.length));
  lane.append(heading);
  for(const lead of items)lane.append(makeCard(lead));
  if(!items.length)lane.append(el('p',query?'Sem resultados':'Sem pedidos','empty'));
  lane.ondragover=e=>{
   if(!dragged)return;
   e.preventDefault();
   lane.classList.add('over');
   const rect=board.getBoundingClientRect();
   if(e.clientX>rect.right-45)board.scrollLeft+=35;
   if(e.clientX<rect.left+45)board.scrollLeft-=35;
  };
  lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('over');};
  lane.ondrop=e=>{
   e.preventDefault();
   lane.classList.remove('over');
   move(dragged,stage);
   dragged=null;
  };
  board.append(lane);
 }
 board.scrollLeft=scroll;
}
function makeCard(lead){
 const card=el('article',undefined,'ticket');
 card.dataset.id=lead.id;
 card.draggable=true;
 card.ondragstart=e=>{
  if(e.target!==card){e.preventDefault();return;}
  dragged=lead;
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain','Matisse');
 };
 card.ondragend=()=>{dragged=null;document.querySelectorAll('.over').forEach(l=>l.classList.remove('over'));};
 const phone=el('a',lead.phone);
 phone.href='tel:'+lead.phone.replace(/[^+0-9]/g,'');
 const select=el('select');
 select.setAttribute('aria-label','Estado de '+lead.name);
 for(const s of data.statuses)select.add(new Option(s,s));
 select.value=lead.status;
 select.onchange=()=>{const stage=select.value;select.value=lead.status;move(lead,stage);};
 card.append(el('time',new Date(lead.created_at).toLocaleString('pt-PT',{dateStyle:'short',timeStyle:'short'})),el('h3',lead.name),el('div',lead.service,'service-name'),phone,select);
 const details=el('details',undefined,'lead-detail');
 details.append(el('summary','Ver pedido e histórico'),el('p',lead.email),el('p','Origem: '+lead.source+' · CTA: '+lead.cta));
 for(const [label,key] of [['Quando','timing'],['Objetivo','goal'],['Observações','notes']])details.append(el('p',label+': '+(lead[key]||'Não indicado')));
 details.append(el('p','Marketing: '+(lead.marketing_consent?'sim':'não')),el('p','Medição: '+(lead.analytics_consent?'sim':'não')),el('p','Informação de privacidade: '+lead.privacy_version),el('p','UTMs: '+lead.utms));
 const history=el('div');let fetched=false;details.ontoggle=async()=>{if(details.open&&!fetched){try{const list=await api('leads/'+lead.id+'/history');history.replaceChildren();for(const row of list)history.append(el('p',new Date(row.created_at).toLocaleString('pt-PT')+' · '+row.action),el('pre',row.detail));fetched=true;}catch(e){history.textContent=e.message;}}};details.append(history);
 const remove=el('button','Eliminar dados deste pedido','button secondary');remove.onclick=async()=>{if(!confirm('Eliminar os dados pessoais e o histórico deste pedido? Esta ação é permanente.'))return;try{await api('leads/'+lead.id,'DELETE',{});await load();}catch(e){$('#crm-status').textContent=e.message;}};details.append(remove);addActions(card,lead,select);card.append(slotButton(lead),details);return card;
}
$('#search').oninput=()=>data&&render();$('#status-filter').onchange=()=>{if(data){render();$('#leads').scrollLeft=0;}};$('#refresh').onclick=load;

const leadForm=$('#lead-form'), serviceForm=$('#service-form');
let editing=null, serviceId=null;
const money=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
const showPrice=c=>c==null?'Valor a definir':money.format(c/100);
const inputPrice=c=>c==null?'':(c/100).toFixed(2).replace('.',',');
function cents(value){
 const v=value.trim().replace(',','.');
 if(!v)return null;
 if(!/^\d{1,6}(\.\d{1,2})?$/.test(v))throw new Error('Indique um valor positivo com até duas casas decimais ou deixe em branco.');
 return Math.round(Number(v)*100);
}
function addActions(card,lead,select){
 const actions=el('div',undefined,'actions');
 const wa=el('a','WhatsApp');
 let number=lead.phone.replace(/\D/g,'').replace(/^00/,'');
 if(number.length===9&&!/^\s*(\+|00)/.test(lead.phone))number='351'+number;
 wa.href='https://wa.me/'+number;
 wa.target='_blank';
 wa.rel='noopener noreferrer';
 const edit=el('button','Editar');
 edit.onclick=()=>openLead(lead);
 actions.append(wa,edit);
 select.before(el('strong',showPrice(lead.price_cents),'amount'),actions);
}
function openLead(lead){
 editing=lead;
 leadForm.reset();
 $('#edit-title').textContent=lead?'Editar lead':'Novo lead';
 for(const key of ['name','phone','email','timing','goal','notes'])leadForm.elements[key].value=lead?.[key]||'';
 const service=leadForm.elements.service;
 service.replaceChildren(new Option('Selecionar…',''));
 for(const item of data.catalog)service.add(new Option(item.name,item.name));
 service.value=lead?.service||'';
 leadForm.elements.price.value=inputPrice(lead?.price_cents);
 service.onchange=()=>{leadForm.elements.price.value=inputPrice(data.catalog.find(s=>s.name===service.value)?.price_cents);};
 leadForm.querySelector('[role=alert]').textContent='';
 $('#editor').showModal();
}
$('#add-lead').onclick=()=>openLead(null);
document.querySelectorAll('.cancel').forEach(button=>button.onclick=()=>button.closest('dialog').close());
function listServices(){
 $('#items').replaceChildren();
 for(const item of data.catalog){
  const row=el('div'),button=el('button','Editar preço');
  button.onclick=()=>{
   serviceId=item.id;
   serviceForm.elements.name.value=item.name;
   serviceForm.elements.name.readOnly=true;
   serviceForm.elements.price.value=inputPrice(item.price_cents);
   $('#save-service').textContent='Guardar preço';
   serviceForm.elements.price.focus();
  };
  row.append(el('span',item.name),el('strong',showPrice(item.price_cents)),button);
  $('#items').append(row);
 }
}
serviceForm.onreset=()=>{
 serviceId=null;
 serviceForm.elements.name.readOnly=false;
 $('#save-service').textContent='Criar serviço';
 serviceForm.querySelector('[role=alert]').textContent='';
};

for(const form of [serviceForm,leadForm]){
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('button:not([type])');
  if(button.disabled)return;
  button.disabled=true;
  const message=form.querySelector('[role=alert]');
  message.textContent='';
  try{
   const body=Object.fromEntries(new FormData(form));
   body.price_cents=cents(body.price);
   delete body.price;
   if(form===serviceForm){
    await api('services','POST',{...body,id:serviceId});
    serviceForm.reset();
    await load();
   }else{
    await api(editing?'leads/'+editing.id:'leads',editing?'PUT':'POST',{...body,updated_at:editing?.updated_at});
    $('#editor').close();
    if(!editing){$('#search').value='';$('#status-filter').value='';$('#leads').scrollLeft=0;}
    await load();
   }
  }catch(err){message.textContent=err.message;}
  finally{button.disabled=false;}
 };
}
const menu=[...document.querySelectorAll('.sidebar nav a')];
function showView(){
 if(location.hash==="#senha"&&!$("#security").open)openSecurity();
 const active=menu.find(a=>a.hash===location.hash)||menu[1];
 for(const link of menu){
  if(link===active)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
 $('#page-title').textContent=active.textContent;
 document.title=active.textContent+' | Matisse CRM';
 $('#overview').hidden=active!==menu[0];
 $('#catalog').hidden=active!==menu[2];
 $('#agenda').hidden=active.hash!=='#agenda';
 if(!$('#agenda').hidden)drawWeek();
 $('#contacts').hidden=!$('#agenda').hidden||!$('#overview').hidden||!$('#catalog').hidden;
 $('#add-lead').hidden=!$('#catalog').hidden||!$('#agenda').hidden;
 if(!$('#catalog').hidden)listServices();
 if(!$('#contacts').hidden)render();
}
window.addEventListener('hashchange',()=>{
 if(!data||$('#crm').hidden)return;
 $('#crm-status').textContent='';
 serviceForm.reset();
 showView();
 window.scrollTo({top:0,behavior:'instant'});
});

const lisbon=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'});
const day=value=>lisbon.format(new Date(value));
function preset(){
 const key=$('#period').value;
 const today=day(Date.now());
 const [y,m,d]=today.split('-').map(Number);
 const iso=(month,date)=>new Date(Date.UTC(y,month-1,date)).toISOString().slice(0,10);
 let from=today,to=today;
 if(key==='all')from=to='';
 if(key==='month')from=iso(m,1);
 if(key==='year')from=iso(1,1);
 if(key==='previous'){from=iso(m-1,1);to=iso(m,0);}
 if(key==='7'||key==='30')from=iso(m,d-Number(key)+1);
 if(key!=='custom'){
  $('#since').value=from;
  $('#until').value=to;
 }
 drawOverview();
}
$('#period').onchange=preset;
for(const field of ['#since','#until'])$(field).onchange=()=>{
 $('#period').value='custom';
 drawOverview();
};
function metric(label,value,caption){
 const card=el('article',undefined,'stat');
 card.append(el('span',label),el('strong',value));
 if(caption)card.append(el('small',caption));
 return card;
}
function bar(value,max,label){
 const p=el('progress');
 p.max=max||1;
 p.value=value;
 p.setAttribute('aria-label',label);
 return p;
}
function drawOverview(){
 if(!data)return;
 const from=$('#since').value,to=$('#until').value;
 const invalid=from&&to&&from>to;
 $('#period-error').textContent=invalid?'A data inicial deve ser anterior ou igual à data final.':'';
 $('#results').hidden=!!invalid;
 if(invalid)return;
 const inside=date=>(!from||date>=from)&&(!to||date<=to);
 const rows=data.report||data.leads;
 const received=rows.filter(r=>inside(day(r.created_at)));
 const done='Serviço realizado',booked='Marcação confirmada';
 const financial=rows.filter(r=>[done,booked].includes(r.status)&&inside(day(r.stage_at||r.created_at)));
 const totals=[0,0],priced=[0,0],counts=[0,0];
 const series=new Map();
 const daily=from&&to&&(Date.parse(to)-Date.parse(from))<=31*86400000;
 for(const r of financial){
  const i=r.status===done?0:1;
  counts[i]++;
  if(r.price_cents==null)continue;
  priced[i]++;
  totals[i]+=r.price_cents;
  const key=day(r.stage_at||r.created_at).slice(0,daily?10:7);
  if(!series.has(key))series.set(key,[0,0]);
  series.get(key)[i]+=r.price_cents;
 }
 $('#finance').replaceChildren(
  metric('Faturamento',showPrice(totals[0]),counts[0]+(counts[0]===1?' serviço realizado':' serviços realizados')),
  metric('Valor previsto',showPrice(totals[1]),counts[1]+(counts[1]===1?' marcação confirmada':' marcações confirmadas')),
  metric('Ticket médio',priced[0]?showPrice(totals[0]/priced[0]):'—',priced[0]+(priced[0]===1?' serviço com valor':' serviços com valor'))
 );
 const missing=financial.length-priced[0]-priced[1];
 $('#price-note').textContent=missing?'Cartões sem preço excluídos dos cálculos: '+missing+'.':'';
 const chart=$('#series');
 chart.replaceChildren();
 const max=Math.max(1,...Array.from(series.values()).flat());
 for(const key of [...series.keys()].sort().reverse()){
  const values=series.get(key),row=el('div',undefined,'period-row');
  const label=key.split('-').reverse().join('/');
  row.append(el('strong',label));
  for(const [i,value] of values.entries()){
   const name=i?'Confirmado':'Realizado';
   const amount=el('span',showPrice(value));
   amount.setAttribute('aria-label',name+' '+amount.textContent);
   row.append(bar(value,max,name+' '+label),amount);
  }
  chart.append(row);
 }
 if(!series.size)chart.append(el('p','Sem serviços realizados ou confirmados com preço neste período.','empty'));
 const converted=received.filter(r=>[done,booked].includes(r.status)).length;
 $('#stats').replaceChildren(
  metric('Total de leads',received.length),
  metric('Marcações confirmadas',received.filter(r=>r.status===booked).length),
  metric('Serviços realizados',received.filter(r=>r.status===done).length),
  metric('Conversão em marcação ou serviço',received.length?(100*converted/received.length).toFixed(1).replace('.',',')+'%':'—')
 );
 $('#groups').replaceChildren();
 for(const [title,key] of [['Por serviço','service'],['Por origem','source'],['Por estado','status']]){
  const panel=el('article'),groups=new Map();
  panel.append(el('h2',title));
  for(const lead of received){
   const label=lead[key]||'Sem indicação';
   groups.set(label,(groups.get(label)||0)+1);
  }
  for(const [label,n] of [...groups].sort((a,b)=>b[1]-a[1])){
   const line=el('div',undefined,'distribution');
   line.append(el('span',label),el('strong',n),bar(n,received.length,label));
   panel.append(line);
  }
  if(!groups.size)panel.append(el('p','Sem registos.','empty'));
  $('#groups').append(panel);
 }
}

const confirmed='Marcação confirmada';
const slotForm=$('#slot-form'), week=$('#week');
let scheduledLead,dragBooking=null;
week.value=day(Date.now());
function plus(date,n){
 const value=new Date(date+'T12:00Z');
 value.setUTCDate(value.getUTCDate()+n);
 return value.toISOString().slice(0,10);
}
const shortDate=d=>d.split('-').reverse().join('/');
function slotButton(lead,agenda=false){
 const slot=lead.appointment_at;
 const label=slot?(agenda?slot.slice(11):shortDate(slot.slice(0,10))+' · '+slot.slice(11)):'+ Definir horário';
 const button=el('button',label,'slot-button');
 button.onclick=()=>openSlot(lead);
 return button;
}
function openSlot(lead,confirm=false,date){
 scheduledLead=lead;
 slotForm.reset();
 $('#slot-person').textContent=lead.name+' · '+lead.service;
 slotForm.elements.date.value=date||lead.appointment_at?.slice(0,10)||day(Date.now());
 slotForm.elements.time.value=lead.appointment_at?.slice(11)||'';
 $('#confirm-label').hidden=lead.status===confirmed;
 slotForm.elements.confirm.checked=confirm||lead.status===confirmed;
 $('#slot-error').textContent='';
 $('#slot').showModal();
}
async function schedule(lead,appointment_at,status){
 await api('leads/'+lead.id,'PATCH',{appointment_at,status,updated_at:lead.updated_at});
 if(status===confirmed)week.value=appointment_at.slice(0,10);
 await load();
 if(!$('#crm-status').textContent)$('#crm-status').textContent=status===confirmed?'Marcação confirmada na agenda.':'Horário guardado. Confirme a marcação para a incluir na agenda.';
}
slotForm.onsubmit=async e=>{
 e.preventDefault();
 const button=slotForm.querySelector('button:not([type])');
 button.disabled=true;
 try{
  const f=slotForm.elements;
  await schedule(scheduledLead,f.date.value+'T'+f.time.value,f.confirm.checked?confirmed:scheduledLead.status);
  $('#slot').close();
 }catch(err){$('#slot-error').textContent=err.message;}
 finally{button.disabled=false;}
};
function booking(lead){
 const card=el('article',undefined,'ticket');
 card.dataset.id=lead.id;
 card.draggable=true;
 card.ondragstart=e=>{
  if(e.target!==card){e.preventDefault();return;}
  dragBooking=lead;
  e.dataTransfer.setData('text/plain','Marcação');
 };
 card.ondragend=()=>{dragBooking=null;document.querySelectorAll('#week-board .over').forEach(l=>l.classList.remove('over'));};
 const phone=el('a',lead.phone);
 phone.href='tel:'+lead.phone.replace(/[^+0-9]/g,'');
 card.append(slotButton(lead,true),el('h3',lead.name),el('div',lead.service),el('strong',showPrice(lead.price_cents),'amount'),phone);
 return card;
}
function drawWeek(){
 const board=$('#week-board'),today=day(Date.now());
 const selected=week.value||today;
 const monday=plus(selected,-((new Date(selected+'T12:00Z').getUTCDay()+6)%7));
 const rows=data.agenda||[];
 const pending=rows.filter(l=>!l.appointment_at);
 $('#pending').hidden=!pending.length;
 $('#pending summary').textContent='Por agendar ('+pending.length+')';
 $('#pending div').replaceChildren(...pending.map(booking));
 board.replaceChildren();
 let total=0;
 for(const [i,name] of ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].entries()){
  const date=plus(monday,i);
  const items=rows.filter(l=>l.appointment_at?.startsWith(date+'T'));
  total+=items.length;
  const lane=el('section',undefined,'lane');
  lane.dataset.date=date;
  if(date===today)lane.classList.add('today');
  const title=el('h2',name);
  title.append(el('span',items.length));
  lane.append(title,el('p',shortDate(date).slice(0,5)+(date===today?' · Hoje':'')));
  lane.append(...items.map(booking));
  if(!items.length)lane.append(el('div','Livre','empty'));
  lane.ondragover=e=>{if(dragBooking){e.preventDefault();lane.classList.add('over');}};
  lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('over');};
  lane.ondrop=async e=>{
   e.preventDefault();
   lane.classList.remove('over');
   const lead=dragBooking;
   dragBooking=null;
   if(!lead||lead.appointment_at?.startsWith(date))return;
   if(!lead.appointment_at)return openSlot(lead,true,date);
   try{await schedule(lead,date+lead.appointment_at.slice(10),confirmed);}
   catch(err){$('#crm-status').textContent=err.message;}
  };
  board.append(lane);
 }
 $('#range').textContent=shortDate(monday)+' – '+shortDate(plus(monday,6))+' · '+total+(total===1?' marcação':' marcações');
 const focus=board.querySelector('[data-date="'+selected+'"]');
 if(focus)board.scrollLeft=focus.offsetLeft-board.firstChild.offsetLeft;
}
function jump(n){
 week.value=n?plus(week.value||day(Date.now()),n):day(Date.now());
 drawWeek();
}
$('#prior').onclick=()=>jump(-7);
$('#next').onclick=()=>jump(7);
$('#today').onclick=()=>jump(0);
week.onchange=()=>{if(week.value)drawWeek();};

const unread=new Set();
let checking=false,known=null;
function clearInbox(){
 known=null;
 unread.clear();
 $('.inbox').hidden=true;
 $('#notice').textContent='';
}
function dismiss(){
 unread.clear();
 $('.inbox').hidden=true;
}
function alertLabel(){
 const enabled=window.Notification?.permission==='granted'&&localStorage.getItem('matisse-alerts')==='on';
 $('#alerts').hidden=!window.Notification;
 $('#alerts').textContent=enabled?'Desativar notificações':'Ativar notificações';
 return enabled;
}
$('#alerts').onclick=async()=>{
 if(alertLabel())localStorage.removeItem('matisse-alerts');
 else if(await Notification.requestPermission()==='granted')localStorage.setItem('matisse-alerts','on');
 else $('#crm-status').textContent='Permita notificações no navegador. Os avisos no CRM continuam ativos.';
 alertLabel();
};
function checkArrivals(next){
 const ids=next.leads.map(l=>l.id);
 if(!known){known=new Set(ids);return;}
 const fresh=ids.filter(id=>!known.has(id));
 for(const id of fresh){known.add(id);unread.add(id);}
 if(!fresh.length)return;
 const title=unread.size===1?'Novo lead recebido':unread.size+' novos leads recebidos';
 $('#notice').textContent=title;
 $('.inbox').hidden=false;
 if(alertLabel()){
  try{
   const alert=new Notification('Matisse CRM',{body:title,tag:'matisse-leads'});
   alert.onclick=()=>{window.focus();if(data&&!$('#crm').hidden)showNew();alert.close();};
  }catch{ $('#crm-status').textContent='Avisos disponíveis apenas dentro do CRM neste navegador.'; }
 }
}
function showNew(){
 $('#search').value='';
 $('#status-filter').value='';
 location.hash='leads-lista';
 showView();
 const card=[...document.querySelectorAll('#leads .ticket')].find(c=>unread.has(c.dataset.id));
 dismiss();
 if(card){card.tabIndex=-1;card.focus();card.scrollIntoView({block:'center'});}
}
$('#view-new').onclick=showNew;
$('#dismiss').onclick=dismiss;
async function poll(){
 if(checking||!data||$('#crm').hidden||saving||dragged||dragBooking||$('dialog[open]'))return;
 checking=true;
 const token=revision;
 try{
  const latest=await api('latest');
  if(token===revision&&latest.id&&(latest.id!==data.leads[0]?.id))await load();
 }catch(error){if(!$('#crm').hidden)$('#crm-status').textContent='Não foi possível verificar novos leads. A tentar novamente.';}
 finally{checking=false;}
}
alertLabel();
setInterval(poll,30000);
window.addEventListener('focus',poll);
load();

function openSecurity(){
 $('#security-error').textContent='';
 $('#security').showModal();
}
$('#change-pass').onclick=openSecurity;
$('#security').onclose=()=>{
 $('#security-form').reset();
 if(location.hash==='#senha')history.replaceState(null,'',location.pathname);
};
$('#security-form').onsubmit=async e=>{
 e.preventDefault();
 const error=$('#security-error');
 const password=$('#new-pass').value;
 if(password!==$('#repeat-pass').value){error.textContent='As duas senhas não coincidem.';return;}
 const save=$('#save-pass');
 save.disabled=true;
 try{
  await api('password','POST',{current:$('#current-pass').value,password});
  $('#security-form').reset();
  history.replaceState(null,'','/admin');sessionStorage.setItem('changed','1');
  location.reload();
 }catch(err){error.textContent=err.message;}
 finally{save.disabled=false;}
};
