import {test,expect} from '@playwright/test';
test('datas de etapa, horário de Lisboa, preços e filtro inclusivo',async({page})=>{
 const statuses=['Serviço realizado','Marcação confirmada'];
 const report=[10000,0,null,4000,8000].map((price_cents,i)=>({
  price_cents,status:statuses[i===3?1:0],created_at:'2026-03-10T12:00:00Z',
  stage_at:i===4?'2026-06-30T22:59:00Z':'2026-06-30T23:00:00Z'
 }));
 await page.route('**/api/admin/leads',route=>route.fulfill({json:{leads:[],statuses,report}}));
 await page.goto('/admin#visao-geral');
 await page.selectOption('#period','custom');
 await page.fill('#since','2026-07-01');
 await page.fill('#until','2026-07-01');
 await expect(page.locator('#finance strong')).toHaveText(['100,00 €','40,00 €','50,00 €']);
 await expect(page.locator('#price-note')).toContainText('excluídos dos cálculos: 1');
 await expect(page.locator('#stats strong').first()).toHaveText('0');
 for(const width of [1440,375]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
 }
 await page.fill('#since','2026-07-02');
 await expect(page.locator('#results')).toBeHidden();
 await page.selectOption('#period','all');
 await expect(page.locator('#finance strong')).toHaveText(['180,00 €','40,00 €','60,00 €']);
});
