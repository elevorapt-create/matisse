const $=s=>document.querySelector(s);let data=null;
function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
async function api(path,method='GET',body){const r=await fetch('/api/admin/'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const b=await r.json();if(!r.ok){if(r.status===401){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#leads').replaceChildren();$('#crm').hidden=true;$('#login').hidden=false;}throw new Error(b.error||'Não foi possível concluir.');}return b;}
let revision=0;
async function load(){const current=++revision;try{const next=await api('leads');if(current!==revision)return;data=next;$('#login').hidden=true;$('#crm').hidden=false;$('#crm-status').textContent='';renderStats();showView();}catch(e){$('#login-status').textContent=e.message;$('#crm-status').textContent=e.message;}}
$('#login-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{await api('login','POST',{password:$('#password').value});$('#password').value='';await load();}catch(error){$('#login-status').textContent=error.message;}finally{button.disabled=false;}};
$('#logout').onclick=async()=>{try{await api('logout','POST',{});revision++;data=null;$('#groups').replaceChildren();$('#stats').replaceChildren();$('#leads').replaceChildren();$('#crm').hidden=true;$('#login').hidden=false;$('#login-status').textContent='Sessão terminada.';}catch(e){$('#crm-status').textContent=e.message;}};
function renderStats(){
 const counts=Object.fromEntries(data.groups.statuses.map(g=>[g.label,g.count]));const scheduled=(counts['Marcação confirmada']||0),attended=(counts['Serviço realizado']||0);
 $('#stats').replaceChildren();for(const [label,value] of [['Total de leads',data.total],['Marcações confirmadas',scheduled],['Serviços realizados',attended],['Conversão em marcação ou serviço',data.total?((scheduled+attended)/data.total*100).toFixed(1)+'%':'0%']]){const node=el('article',undefined,'stat');node.append(el('strong',value),el('span',label));$('#stats').append(node);}
 $('#groups').replaceChildren();for(const [label,key] of [['Por serviço','services'],['Por origem','sources'],['Por estado','statuses']]){const card=el('article');card.append(el('h2',label));const list=el('ul');for(const row of data.groups[key])list.append(el('li',`${row.label}: ${row.count}`));if(!data.groups[key].length)list.append(el('li','Ainda sem registos.'));card.append(list);$('#groups').append(card);}
 const selected=$('#status-filter').value;$('#status-filter').replaceChildren(new Option('Todos os estados',''));for(const s of data.statuses)$('#status-filter').add(new Option(s,s));$('#status-filter').value=selected;
}
let dragged=null, saving=false;
async function move(lead,status){
 if(saving||!lead||lead.status===status||!data.statuses.includes(status))return;
 saving=true;
 $('#leads').inert=true;
 $('#crm-status').textContent='A guardar…';
 try{
  await api('leads/'+lead.id,'PATCH',{status});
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
 const remove=el('button','Eliminar dados deste pedido','button secondary');remove.onclick=async()=>{if(!confirm('Eliminar os dados pessoais e o histórico deste pedido? Esta ação é permanente.'))return;try{await api('leads/'+lead.id,'DELETE',{});await load();}catch(e){$('#crm-status').textContent=e.message;}};details.append(remove);addActions(card,lead,select);card.append(details);return card;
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
 const active=menu.find(a=>a.hash===location.hash)||menu[1];
 for(const link of menu){
  if(link===active)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
 $('#page-title').textContent=active.textContent;
 document.title=active.textContent+' | Matisse CRM';
 $('#overview').hidden=active!==menu[0];
 $('#catalog').hidden=active!==menu[2];
 $('#contacts').hidden=!$('#overview').hidden||!$('#catalog').hidden;
 $('#add-lead').hidden=!$('#catalog').hidden;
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
load();
