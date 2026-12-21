const serviceData = [
 {name:'Mechas e iluminação',image:'mechas.webp',alt:'Mechas claras em cabelo ondulado',description:'Luz e dimensão para um visual com a sua expressão. Conte-nos como imagina o seu próximo cabelo.'},
 {name:'Coloração personalizada',image:'cobre.webp',alt:'Cabelo acobreado com ondas suaves',description:'Uma escolha de cor que começa por conhecer os seus objetivos, preferências e rotina.'},
 {name:'Cortes femininos',image:'corte.webp',alt:'Corte à altura do queixo com risca lateral',description:'Forma, movimento e expressão. Partilhe o estilo que procura e como gosta de cuidar do seu cabelo.'},
 {name:'Alisamentos',image:'liso.webp',alt:'Cabelo loiro liso com franja',description:'Converse connosco sobre a sua textura, os cuidados atuais e o resultado que gostaria de alcançar.'},
 {name:'Visagismo',image:'visagismo.webp',alt:'Ondas loiras a emoldurar o rosto',description:'Um olhar personalizado sobre a relação entre o cabelo, a sua imagem e a forma como se quer expressar.'},
 {name:'Consultoria de cor',image:'tons.webp',alt:'Reflexos claros sobre uma base castanha',description:'Explore tonalidades e possibilidades antes de escolher o seu próximo visual. O ponto de partida é a sua identidade.'}
];
const tabs = [...document.querySelectorAll('[data-tab]')];
function selectService(index, focus = false) {
 const service = serviceData[index];
 tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;});
 const panel = document.querySelector('#service-panel');
 panel.setAttribute('aria-labelledby',tabs[index].id);
 document.querySelector('#detail-title').textContent=service.name;
 document.querySelector('#detail-description').textContent=service.description;
 const image=document.querySelector('#detail-image');image.src='/assets/'+service.image;image.alt=service.alt;image.width=service.image==="visagismo.webp"?1333:1440;image.height=service.image==="visagismo.webp"?2000:service.image==="cobre.webp"?1614:1920;
 document.querySelector('#detail-contact').dataset.service=service.name;
 if(focus)tabs[index].focus();
 document.dispatchEvent(new CustomEvent('matisse:view-service'));
}
tabs.forEach((tab,index)=>{
 tab.addEventListener('click',()=>selectService(index));
 tab.addEventListener('keydown',event=>{
  let next=index;
  if(event.key==='ArrowDown'||event.key==='ArrowRight')next=(index+1)%tabs.length;
  else if(event.key==='ArrowUp'||event.key==='ArrowLeft')next=(index-1+tabs.length)%tabs.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=tabs.length-1;
  else return;
  event.preventDefault();selectService(next,true);
 });
});
function enableCarousel(rail) {
 let drag=null;
 rail.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='mouse'||event.button!==0||event.target.closest('button,a,input,select,textarea'))return;
  drag={id:event.pointerId,x:event.clientX,left:rail.scrollLeft};
  rail.setPointerCapture(event.pointerId);rail.classList.add('is-dragging');event.preventDefault();
 });
 rail.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  rail.scrollLeft=drag.left-(event.clientX-drag.x);
 });
 function stopDrag(event){
  if(!drag||event.pointerId!==drag.id)return;
  if(rail.hasPointerCapture(drag.id))rail.releasePointerCapture(drag.id);
  drag=null;rail.classList.remove('is-dragging');
 }
 rail.addEventListener('pointerup',stopDrag);
 rail.addEventListener('pointercancel',stopDrag);
 rail.addEventListener('lostpointercapture',()=>{drag=null;rail.classList.remove('is-dragging');});
 rail.addEventListener('keydown',event=>{
  if(event.target!==rail)return;
  const step=rail.children[0].getBoundingClientRect().width+(parseFloat(getComputedStyle(rail).columnGap)||0);
  let left;
  if(event.key==='ArrowRight')left=rail.scrollLeft+step;
  else if(event.key==='ArrowLeft')left=rail.scrollLeft-step;
  else if(event.key==='Home')left=0;
  else if(event.key==='End')left=rail.scrollWidth;
  else return;
  event.preventDefault();rail.scrollTo({left,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 });
}
enableCarousel(document.querySelector('#service-rail'));
enableCarousel(document.querySelector('#professional-rail'));
document.querySelector('#load-map').addEventListener('click',()=>{
 const frame=document.createElement('iframe');
 frame.title='Localização da Matisse By Jaine Matos em Vila Nova de Gaia';
 frame.src='https://www.google.com/maps?hl=pt-PT&q='+encodeURIComponent('Av. da República 1226 7.º andar, 4430-204 Vila Nova de Gaia, Portugal')+'&z=17&output=embed';
 frame.loading='lazy';frame.referrerPolicy='no-referrer';frame.allowFullscreen=true;
 document.querySelector('#location-map').append(frame);
 document.querySelector('#map-consent').hidden=true;
});
