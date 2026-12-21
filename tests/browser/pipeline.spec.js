import {test,expect} from '@playwright/test';
test('pipeline: arrastar, pesquisar e mudar de etapa no telemóvel',async({page})=>{
 const statuses=['Novo lead','Contactado','Em acompanhamento','Marcação confirmada','Serviço realizado','Perdido'];
 const leads=['Ana Silva','Joana Cruz','Maria Sousa','Carla Lopes','Rita Dias'].map((name,id)=>({name,id,status:statuses[id],phone:'+351 000 000 000',service:['Mechas e iluminação','Cortes femininos','Visagismo','Consultoria de cor','Alisamentos'][id],created_at:Date.now()}));
 await page.route('**/api/admin/**',route=>{
  const req=route.request();
  if(req.method()==='PATCH')leads[0].status=req.postDataJSON().status;
  return route.fulfill({json:{leads,statuses,total:5,groups:{statuses:leads.map(l=>({label:l.status,count:1})),services:[],sources:[]}}});
 });
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/admin');
 await expect(page.locator('.lane')).toHaveCount(6);
 await page.locator('.stage-0 .ticket').dragTo(page.locator('.stage-1 h2'));
 await expect(page.locator('.stage-1 .ticket')).toHaveCount(2);
 await page.setViewportSize({width:390,height:844});
 await page.fill('#search','Ana Silva');
 await expect(page.locator('.ticket')).toHaveCount(1);
 await page.locator('.ticket select').selectOption('Serviço realizado');
 await expect(page.locator('.stage-4')).toContainText('Ana Silva');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test('menu do CRM em computador e telemóvel',async({page})=>{
 const statuses=['Novo lead'];
 const leads=[{name:'Ana Silva',phone:'912345678',status:statuses[0],service:'Corte',created_at:Date.now()}];
 await page.route('**/api/admin/**',route=>route.fulfill({json:{leads,statuses,total:1,groups:{statuses:[],services:[],sources:[]},catalog:[{name:'Corte'}]}}));
 await page.goto('/admin');
 for(const width of [1440,375]){
  await page.setViewportSize({width,height:830});
  for(const [name,target] of [['Visão geral','#stats'],['Serviços','#items'],['Leads','.directory .ticket'],['Pipeline','.lane']]){
   await page.getByRole('link',{name,exact:true}).click();
   await expect(page.locator(target)).toBeVisible();
   await expect(page.locator('[aria-current=page]')).toHaveText(name);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
 }
});

test('aviso de entrada externa sem repetir contactos conhecidos',async({page})=>{
 const statuses=['Novo lead'];
 const leads=[{id:'a',name:'Ana Silva',phone:'912345678',status:statuses[0],service:'Corte',created_at:Date.now()}];
 await page.route('**/api/admin/**',route=>route.fulfill({json:route.request().url().endsWith('latest')?{id:leads[0].id}:{leads,statuses,report:leads,total:leads.length,agenda:[]}}));
 await page.goto('/admin#agenda');
 await expect(page.locator('#week-board .lane')).toHaveCount(7);
 await expect(page.locator('.inbox')).toBeHidden();
 leads.unshift({...leads[0],name:'Maria Lopes',id:'b'});
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect(page.locator('#notice')).toHaveText('Novo lead recebido');
 await page.click('#view-new');
 await expect(page.locator('.ticket').first()).toContainText('Maria Lopes');
 await page.click('#refresh');
 await expect(page.locator('.inbox')).toBeHidden();
});
