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
