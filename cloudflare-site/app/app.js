import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';
const SUPABASE_URL='https://ladygo-api.nasral08-16.workers.dev/supabase';
const SUPABASE_KEY='sb_publishable_4JdUP9EAqd9GPrywdL6F1w_J1Ha8p5Z';
const YANDEX_MAPS_KEY='3e6367e5-a4dc-41f6-b3a3-15ca49670cc4';
const db=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);$('year').textContent=new Date().getFullYear();
let session=null,profile=null,tab='home',channel=null,map=null,routeLine=null,pickup=null,destination=null,quote=null,driverOnline=false,gpsWatch=null,refreshBusy=false,registerMode=false,myApplication=null,notifications=[],applicationPhotoAvatar=null,applicationPhotoCar=null,refreshTimer=null,suggestTimer=null,suggestSeq=0,yandexLoadPromise=null,mapPickTarget=null;
const status=msg=>$('auth-message').textContent=msg;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const roles={admin:'Администратор',driver:'Водитель',passenger:'Пассажир'};
const stateNames={new:'Ищем водителя',accepted:'Водитель назначен',arrived:'Водитель на месте',in_progress:'Поездка началась',completed:'Завершена',cancelled:'Отменена',declined:'Отклонена'};
function phoneEmail(value){const v=value.trim();if(v.includes('@'))return v.toLowerCase();const d=v.replace(/\D/g,'');const n=d.startsWith('8')?'7'+d.slice(1):d.startsWith('7')?d:'7'+d;return 'phone-'+n+'@auth.ladygo.app'}

async function verifyAuthGateway(){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch(SUPABASE_URL+'/auth/v1/health',{
   method:'GET',mode:'cors',cache:'no-store',signal:controller.signal,
   headers:{apikey:SUPABASE_KEY,'x-client-info':'ladygo-web-auth-check/1.0'}
  });
  if(response.status>=500)throw new Error('Сервер авторизации временно недоступен (HTTP '+response.status+').');
  if(response.status===401||response.status===403)throw new Error('Сервер отклонил ключ доступа веб-приложения (HTTP '+response.status+').');
  return true;
 }catch(error){
  if(error.name==='AbortError')throw new Error('Сервер LadyGo не ответил за 12 секунд. Проверьте соединение и повторите попытку.');
  if(error instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(error.message||'')){
   throw new Error('Браузер не может связаться с сервером LadyGo. Проверьте интернет и доступность API-шлюза.');
  }
  throw error;
 }finally{clearTimeout(timeout)}
}
function authErrorMessage(error){
 const message=String(error?.message||'');
 if(error instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(message))return 'Нет соединения с сервером авторизации LadyGo. Проверьте интернет и повторите попытку.';
 return message||'Не удалось выполнить операцию.';
}
function messageBox(msg){return '<div class="notice">'+esc(msg)+'</div>'}
async function ensureYandex(){
 if(window.ymaps&&typeof window.ymaps.ready==='function'){
  await new Promise((resolve,reject)=>{try{window.ymaps.ready(resolve)}catch(e){reject(e)}});
  return window.ymaps;
 }
 if(yandexLoadPromise)return yandexLoadPromise;
 yandexLoadPromise=new Promise((resolve,reject)=>{
  let done=false,timer=null;
  const fail=msg=>{if(done)return;done=true;if(timer)clearTimeout(timer);yandexLoadPromise=null;reject(new Error(msg))};
  const succeed=()=>{
   if(done)return;
   if(!window.ymaps||typeof window.ymaps.ready!=='function'){fail('Яндекс API загрузился без объекта ymaps. Проверьте JavaScript API key.');return}
   window.ymaps.ready(()=>{if(done)return;done=true;if(timer)clearTimeout(timer);resolve(window.ymaps)});
  };
  let script=document.querySelector('script[data-ladygo-yandex="true"]');
  if(!script){
   script=document.createElement('script');
   script.dataset.ladygoYandex='true';
   script.async=true;
   script.src='https://api-maps.yandex.ru/2.1/?apikey='+encodeURIComponent(YANDEX_MAPS_KEY)+'&lang=ru_RU';
   script.addEventListener('load',succeed,{once:true});
   script.addEventListener('error',()=>fail('Браузер не смог загрузить api-maps.yandex.ru. Проверьте интернет, блокировщик и доменные ограничения ключа.'),{once:true});
   timer=setTimeout(()=>fail('Яндекс Карты не ответили за 20 секунд.'),20000);
   document.head.appendChild(script);
  }else{
   script.addEventListener('load',succeed,{once:true});
   script.addEventListener('error',()=>fail('Ошибка загрузки JavaScript API Яндекс Карт.'),{once:true});
   timer=setTimeout(()=>fail('Загрузка Яндекс Карт зависла.'),20000);
   if(window.ymaps)succeed();
  }
 });
 return yandexLoadPromise;
}
function item(title,meta,body=''){return '<div class="item"><strong>'+esc(title)+'</strong><span class="muted">'+esc(meta||'')+'</span>'+body+'</div>'}
function btn(label,action,cls='outline',data=''){return '<button class="'+cls+'" data-action="'+action+'" '+data+'>'+esc(label)+'</button>'}
async function start(){const {data:{session:s}}=await db.auth.getSession();if(s)await enter(s);else $('connection').textContent='Подключено к серверу LadyGo'}
async function enter(s){session=s;$('auth').hidden=true;$('workspace').hidden=false;$('connection').textContent='Соединение установлено';const {data,error}=await db.from('profiles').select('*').eq('id',s.user.id).maybeSingle();if(error)throw error;profile=data||{id:s.user.id,role:'passenger'};$('greeting').textContent='LadyGo';$('role-label').textContent=roles[profile.role]||'Аккаунт';if(profile.role==='passenger')tab='home';if(profile.role==='driver')tab='home';if(profile.role==='admin')tab='home';buildTabs();await render();if(channel)db.removeChannel(channel);channel=db.channel('web-user-'+s.user.id).on('postgres_changes',{event:'*',schema:'public',table:'orders'},()=>refresh()).on('postgres_changes',{event:'*',schema:'public',table:'order_offers',filter:'driver_id=eq.'+s.user.id},()=>refresh()).on('postgres_changes',{event:'*',schema:'public',table:'notifications',filter:'user_id=eq.'+s.user.id},()=>refresh()).subscribe();if(refreshTimer)clearInterval(refreshTimer);refreshTimer=setInterval(()=>refresh(),9000)}
function tabList(){if(profile.role==='admin')return [['home','Обзор'],['orders','Поездки'],['drivers','Водители'],['applications','Заявки'],['support','Поддержка'],['notifications','Уведомления'],...(profile.is_super_admin?[['admins','Админы']]:[])];if(profile.role==='driver')return [['home','Работа'],['orders','Заказы'],['history','История'],['support','Поддержка'],['notifications','Уведомления'],['profile','Профиль']];return [['home','Заказать'],['orders','Статус'],['history','История'],['apply','Стать водителем'],['support','Поддержка'],['notifications','Уведомления'],['profile','Профиль']]}
function buildTabs(){$('tabs').innerHTML=tabList().map(([id,label])=>'<button type="button" data-tab="'+id+'" class="'+(id===tab?'active':'')+'" aria-current="'+(id===tab?'page':'false')+'">'+label+'</button>').join('');$('tabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()})}
async function refresh(){if(!session||refreshBusy)return;if(profile.role==='passenger'&&!['orders','history','notifications'].includes(tab))return;if(profile.role==='driver'&&!['home','orders','history','notifications'].includes(tab))return;if(profile.role==='admin'&&!['home','orders','drivers','applications','notifications'].includes(tab))return;refreshBusy=true;try{await render()}catch(e){console.error(e)}finally{refreshBusy=false}}
async function render(){buildTabs();const box=$('content');box.innerHTML='<p>Загружаем…</p>';try{if(tab==='notifications')return await renderNotifications(box);if(profile.role==='passenger')return await renderPassenger(box);if(profile.role==='driver')return await renderDriver(box);if(profile.role==='admin')return await renderAdmin(box)}catch(e){box.innerHTML=messageBox(e.message||'Ошибка загрузки')}}
function orderCard(o,admin=false,passenger=false){const visible=admin||passenger||o.status==='completed',price=visible?money(o.price_rub||o.estimated_price_rub):'Стоимость доступна после завершения поездки';return '<div class="item trip-item"><strong>'+esc(o.pickup_address)+' → '+esc(o.destination_address)+'</strong><span class="muted">'+esc(stateNames[o.status]||o.status)+' · '+new Date(o.created_at).toLocaleString('ru-RU')+'</span><p>'+esc(price)+'</p>'+(o.scheduled_at?'<span class="muted">Предзаказ: '+esc(new Date(o.scheduled_at).toLocaleString('ru-RU'))+'</span>':'')+(o.status==='new'&&!admin&&!passenger?btn('Отменить заказ','cancel','outline','data-id="'+o.id+'"'):'')+'</div>'}
async function loadPassengerOrders(){const {data,error}=await db.from('orders').select('*').eq('passenger_id',session.user.id).order('created_at',{ascending:false}).limit(100);if(error)throw error;return data||[]}
async function renderPassenger(box){
if(tab==='orders'||tab==='history'){
 const rows=await loadPassengerOrders(),active=rows.filter(x=>['new','accepted','arrived','in_progress'].includes(x.status)),list=tab==='orders'?active:rows.filter(x=>['completed','cancelled','declined'].includes(x.status));
 if(tab==='orders'&&active[0]){const o=active[0];let driver=null;if(o.driver_id){const q=await db.from('driver_profiles').select('display_name,phone,avatar_url,vehicle_make,vehicle_model,vehicle_color,vehicle_plate,vehicle_photo_url').eq('driver_id',o.driver_id).maybeSingle();driver=q.data||null}
 const current=['new','accepted','arrived','in_progress'].indexOf(o.status);
 box.innerHTML='<div class="trip-status-head"><div class="eyebrow">ТЕКУЩАЯ ПОЕЗДКА</div><h2>'+esc(stateNames[o.status]||o.status)+'</h2><p>'+esc(new Date(o.created_at).toLocaleString('ru-RU'))+'</p></div><div class="trip-route"><div class="route-point pickup-point"><b>А</b><div><small>ОТКУДА</small><strong>'+esc(o.pickup_address)+'</strong></div></div><div class="route-point destination-point"><b>Б</b><div><small>КУДА</small><strong>'+esc(o.destination_address)+'</strong></div></div></div><div class="trip-progress">'+[['new','Поиск водителя'],['accepted','Водитель назначен'],['arrived','Водитель на месте'],['in_progress','Поездка началась']].map((p,i)=>'<div class="progress-step '+(i<=current?'done':'')+'"><i>'+(i<current?'✓':i+1)+'</i><span>'+p[1]+'</span></div>').join('')+'</div>'+(driver?'<div class="driver-summary"><div><strong>'+esc(driver.display_name||'Ваш водитель')+'</strong><p>'+esc([driver.vehicle_make,driver.vehicle_model,driver.vehicle_color].filter(Boolean).join(' · '))+'</p><p>'+esc(driver.phone||'')+'</p></div>'+(driver.vehicle_plate?'<span class="plate">'+esc(driver.vehicle_plate)+'</span>':'')+'</div>':'<div class="notice">'+(o.status==='new'?'Подбираем ближайшего свободного водителя.':'Данные водителя появятся здесь.')+'</div>')+'<div class="fare"><span>Стоимость поездки</span><strong>'+money(o.price_rub||o.estimated_price_rub||0)+'</strong></div>'+(o.status==='new'?btn('Отменить заказ','cancel','outline','data-id="'+o.id+'"'):'')+btn('Обновить статус','refresh','outline');
 wireActions();return}
 box.innerHTML='<h2>'+(tab==='orders'?'Мои поездки':'История поездок')+'</h2>'+(list.length?list.map(o=>orderCard(o,false,true)).join(''):'<div class="empty">'+(tab==='orders'?'Активных поездок нет':'История пока пуста')+'</div>');wireActions();return}
if(tab==='apply')return renderDriverApplication(box);
if(tab==='support')return renderSupport(box);
if(tab==='profile'){await loadMyApplication();box.innerHTML='<h2>Профиль</h2><div class="profile-hero"><div class="profile-avatar">'+esc((profile.full_name||profile.phone||'L').slice(0,1).toUpperCase())+'</div><div><strong>'+esc(profile.full_name||'Пассажир LadyGo')+'</strong><p>'+esc(profile.phone||session.user.email||'')+'</p><span class="muted">Пассажир</span></div></div>'+item('Мои поездки','Заказы, статусы и история',btn('Открыть','orders','outline'))+(myApplication?item('Заявка водителя',myApplication.status==='approved'?'Одобрена':myApplication.status==='pending'?'На проверке':myApplication.status==='rejected'?'Отклонена':'Сохранена',myApplication.review_note?'<p>'+esc(myApplication.review_note)+'</p>':''):item('Работа в LadyGo','Подключиться к сервису водителей',btn('Заполнить анкету','go-apply','primary')))+item('Уведомления','Сообщения о поездках и ответах поддержки',btn('Открыть','notifications','outline'))+item('Поддержка','Вопросы и обращения',btn('Написать','support','outline'))+btn('Установить на главный экран','install','outline')+btn('Выйти из аккаунта','logout','outline');wireActions();return}
const active=(await loadPassengerOrders()).find(x=>['new','accepted','arrived','in_progress'].includes(x.status));if(active){tab='orders';return renderPassenger(box)}
box.innerHTML='<div class="booking-title"><div class="eyebrow">LADYGO · ПОЕЗДКИ С ЗАБОТОЙ</div><h2>Куда поедем?</h2></div><div id="map" class="mapbox"></div><div class="booking"><label>Откуда<input id="pickup-address" placeholder="Место подачи" autocomplete="street-address"></label><label>Куда<input id="destination-address" placeholder="Куда поедем?" autocomplete="street-address"></label><div class="tariff-options"><label class="tariff-option"><input type="radio" name="tariff" value="economy" checked><span><b>Женский</b><small>Поездки для женщин</small></span></label><label class="tariff-option"><input type="radio" name="tariff" value="comfort"><span><b>Детский</b><small>Поездки с детьми</small></span></label><label class="tariff-option"><input type="radio" name="tariff" value="comfort_plus"><span><b>Доставка</b><small>Доставка вещей и заказов</small></span></label></div><div class="twocol"><label>Оплата<select id="payment"><option value="cash">Наличные</option><option value="transfer_to_driver">Перевод водителю</option></select></label><label>Телефон<input id="passenger-phone" placeholder="+7 900 000-00-00" value="'+esc(profile.phone||'')+'"></label></div><details class="preorder"><summary>Запланировать поездку</summary><label>Дата и время<input id="scheduled" type="datetime-local"></label><small>Предзаказ доступен от 30 минут до 3 дней вперёд.</small></details><div class="actions-row">'+btn('Моё местоположение','locate','outline')+btn('Рассчитать цену','quote','primary')+'</div><div id="quote-result"></div><div id="booking-message" class="hint"></div></div>';
initYandexMap();$('content').querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>handleAction(b.dataset.action,b.dataset.id,b.dataset));document.querySelectorAll('input[name="tariff"]').forEach(el=>el.addEventListener('change',()=>{quote=null;$('quote-result').innerHTML=''}));$('pickup-address').onchange=()=>{pickup=null;quote=null};$('destination-address').onchange=()=>{destination=null;quote=null};
const now=new Date(),min=new Date(now.getTime()+30*60000),max=new Date(now.getTime()+3*86400000),dateInput=$('scheduled');if(dateInput){dateInput.min=toLocalDateTime(min);dateInput.max=toLocalDateTime(max);dateInput.addEventListener('change',()=>{const v=new Date(dateInput.value);if(dateInput.value&&(v<min||v>max)){dateInput.value='';$('booking-message').textContent='Предзаказ можно оформить минимум за 30 минут и максимум за 3 дня.'}})}
}
function toLocalDateTime(date){const d=new Date(date.getTime()-date.getTimezoneOffset()*60000);return d.toISOString().slice(0,16)}
async function renderSupport(box){const {data,error}=await db.from('support_tickets').select('id,subject,message,status,admin_reply,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(30);if(error)throw error;box.innerHTML='<div class="eyebrow">LADYGO · ПОМОЩЬ</div><h2>Поддержка и обращения</h2><form id="ticket-form"><label>Тема<input id="ticket-subject" required minlength="3" maxlength="120" placeholder="Кратко опишите вопрос"></label><label>Описание проблемы<textarea id="ticket-message" required minlength="10" maxlength="4000" rows="5" placeholder="Что произошло? На каком экране?"></textarea></label><button class="primary">Отправить обращение</button></form><h3>Мои обращения</h3>'+(data?.length?data.map(t=>item(t.subject,(t.status==='open'?'Открыто':t.status==='resolved'?'Закрыто':'В работе')+' · '+new Date(t.created_at).toLocaleString('ru-RU'),'<p>'+esc(t.message)+'</p>'+(t.admin_reply?messageBox('Ответ поддержки: '+t.admin_reply):'<span class="muted">Ожидает ответа</span>'))).join(''):'<div class="empty">Обращений пока нет</div>');$('ticket-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.from('support_tickets').insert({user_id:session.user.id,subject:$('ticket-subject').value.trim(),message:$('ticket-message').value.trim()});if(error)return alert(error.message);await render()}}

async function loadMyApplication(){const {data,error}=await db.from('driver_applications').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(1).maybeSingle();if(error)throw error;myApplication=data||null}
async function renderDriverApplication(box){await loadMyApplication();if(myApplication?.status==='pending'){box.innerHTML='<div class="eyebrow">LADYGO · ВОДИТЕЛЬ</div><h2>Заявка на проверке</h2>'+messageBox('Анкета уже отправлена. Администратор проверит документы и обновит статус в этом разделе.')+item(myApplication.full_name,myApplication.phone,[myApplication.vehicle_make,myApplication.vehicle_model,myApplication.vehicle_color,myApplication.vehicle_plate].filter(Boolean).join(' · '));return}
const a=myApplication||{};box.innerHTML='<div class="eyebrow">LADYGO · ПОДКЛЮЧЕНИЕ ВОДИТЕЛЯ</div><h2>Анкета водителя</h2><p>Заполни данные. Заявка появится у администратора после отправки.</p><form id="driver-application-form"><label>ФИО полностью *<input id="app-full-name" required value="'+esc(a.full_name||profile.full_name||'')+'" autocomplete="name"></label><label>Номер телефона *<input id="app-phone" required value="'+esc(a.phone||profile.phone||'')+'" inputmode="tel" placeholder="+7 999 123-45-67"></label><label>Стаж вождения<input id="app-experience" value="'+esc(a.experience||'')+'" placeholder="Например: 5 лет"></label><h3>Автомобиль</h3><div class="twocol"><label>Марка *<input id="app-make" required value="'+esc(a.vehicle_make||'')+'" placeholder="Kia"></label><label>Модель *<input id="app-model" required value="'+esc(a.vehicle_model||'')+'" placeholder="Rio"></label></div><div class="twocol"><label>Цвет<input id="app-color" value="'+esc(a.vehicle_color||'')+'"></label><label>Госномер<input id="app-plate" value="'+esc(a.vehicle_plate||'')+'"></label></div><label>Год выпуска<input id="app-year" type="number" min="1990" max="'+new Date().getFullYear()+'" value="'+esc(a.vehicle_year||'')+'"></label><label>Информация о водительском удостоверении<input id="app-license" value="'+esc(a.license_info||'')+'" placeholder="Категория и стаж"></label><h3>Фотографии</h3><div class="photo-upload-grid"><label class="upload-tile">Фото профиля<input id="app-avatar-file" type="file" accept="image/*"><small>Добавить фото</small></label><label class="upload-tile">Фото автомобиля<input id="app-car-file" type="file" accept="image/*"><small>Добавить фото</small></label></div><label class="adult-check"><input id="app-adult" type="checkbox" required> Мне исполнилось 18 лет</label><p class="hint">Фото загружаются в закрытое хранилище LadyGo и доступны для проверки администратору.</p><button class="primary" type="submit">Отправить анкету</button><p class="hint" id="app-result"></p></form>';
const upload=async(file,kind)=>{if(!file)return null;if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Разрешены изображения JPG, PNG или WebP');if(file.size>5*1024*1024)throw Error('Файл больше 5 МБ');const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg',path=session.user.id+'/application-'+kind+'-'+Date.now()+'.'+ext;const {error}=await db.storage.from('ladygo-driver-media').upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;return path};
$('app-avatar-file').onchange=async e=>{try{applicationPhotoAvatar=await upload(e.target.files[0],'avatar')||applicationPhotoAvatar;e.target.parentElement.querySelector('small').textContent='Фото загружено'}catch(err){alert(err.message)}};
$('app-car-file').onchange=async e=>{try{applicationPhotoCar=await upload(e.target.files[0],'vehicle')||applicationPhotoCar;e.target.parentElement.querySelector('small').textContent='Фото загружено'}catch(err){alert(err.message)}};
$('driver-application-form').onsubmit=async e=>{e.preventDefault();const result=$('app-result');result.textContent='Отправляем анкету…';const row={user_id:session.user.id,full_name:$('app-full-name').value.trim(),phone:$('app-phone').value.trim(),experience:$('app-experience').value.trim()||null,vehicle_make:$('app-make').value.trim(),vehicle_model:$('app-model').value.trim(),vehicle_color:$('app-color').value.trim()||null,vehicle_plate:$('app-plate').value.trim()||null,vehicle_year:$('app-year').value?Number($('app-year').value):null,license_info:$('app-license').value.trim()||'Документы будут проверены администратором лично.',avatar_url:applicationPhotoAvatar||null,vehicle_photo_url:applicationPhotoCar||null,vehicle_class:'economy',status:'pending'};try{const {data:pending,error:pe}=await db.from('driver_applications').select('id').eq('user_id',session.user.id).eq('status','pending').limit(1).maybeSingle();if(pe)throw pe;if(pending)throw Error('У вас уже есть заявка на проверке.');const {error}=await db.from('driver_applications').insert(row);if(error)throw error;await loadMyApplication();tab='profile';await render()}catch(err){result.textContent=err.message||'Не удалось отправить анкету'}}
}
async function renderNotifications(box){const {data,error}=await db.from('notifications').select('id,kind,title,body,created_at,read_at,order_id').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(50);if(error)throw error;notifications=data||[];box.innerHTML='<div class="row-between"><div><div class="eyebrow">LADYGO</div><h2>Уведомления</h2></div>'+(notifications.some(x=>!x.read_at)?btn('Прочитать все','notifications-read-all','outline'):'')+'</div>'+(notifications.length?notifications.map(n=>'<button type="button" class="notification-item '+(!n.read_at?'unread':'')+'" data-notification="'+n.id+'"><strong>'+esc(n.title||'Уведомление LadyGo')+'</strong><p>'+esc(n.body||'')+'</p><small>'+esc(n.created_at?new Date(n.created_at).toLocaleString('ru-RU'):'')+'</small></button>').join(''):'<div class="empty">Пока нет уведомлений. Здесь появятся статусы поездок и ответы поддержки.</div>');
box.querySelectorAll('[data-notification]').forEach(b=>b.onclick=async()=>{const id=b.dataset.notification,{error}=await db.from('notifications').update({read_at:new Date().toISOString()}).eq('id',id).eq('user_id',session.user.id);if(error)alert(error.message);else await renderNotifications(box)});
box.querySelector('[data-action="notifications-read-all"]')?.addEventListener('click',async()=>{const {error}=await db.from('notifications').update({read_at:new Date().toISOString()}).eq('user_id',session.user.id).is('read_at',null);if(error)alert(error.message);else await renderNotifications(box)});
}
async function renderDriver(box){
 if(tab==='support')return renderSupport(box);
 if(tab==='profile'){
  const [v,r]=await Promise.all([
   db.from('driver_profiles').select('display_name,phone,avatar_url,vehicle_make,vehicle_model,vehicle_color,vehicle_plate,vehicle_year,vehicle_photo_url').eq('driver_id',session.user.id).maybeSingle(),
   db.from('orders').select('price_rub,completed_at,status').eq('driver_id',session.user.id).eq('status','completed').gte('completed_at',new Date(Date.now()-86400000).toISOString()).limit(200)
  ]);
  if(v.error)throw v.error;if(r.error)throw r.error;
  const driver=v.data||{},sum=(r.data||[]).reduce((a,o)=>a+Number(o.price_rub||0),0);
  let avatar=null,car=null;
  if(driver.avatar_url){const q=await db.storage.from('ladygo-driver-media').createSignedUrl(driver.avatar_url,3600);avatar=q.data?.signedUrl||null}
  if(driver.vehicle_photo_url){const q=await db.storage.from('ladygo-driver-media').createSignedUrl(driver.vehicle_photo_url,3600);car=q.data?.signedUrl||null}
  box.innerHTML='<h2>Профиль водителя</h2><div class="profile-hero">'+(avatar?'<img class="profile-avatar-img" src="'+esc(avatar)+'" alt="Фото водителя">':'<div class="profile-avatar">В</div>')+'<div><strong>'+esc(driver.display_name||profile.full_name||'Водитель LadyGo')+'</strong><p>'+esc(driver.phone||profile.phone||'')+'</p></div></div><div class="stats"><div><b>'+money(sum)+'</b><span>Заработок за 24 часа</span></div><div><b>'+(r.data||[]).length+'</b><span>Завершено за 24 часа</span></div></div><h3>Автомобиль</h3>'+(car?'<img class="profile-car-img" src="'+esc(car)+'" alt="Автомобиль">':'')+item([driver.vehicle_make,driver.vehicle_model].filter(Boolean).join(' '),[driver.vehicle_color,driver.vehicle_plate,driver.vehicle_year].filter(Boolean).join(' · '))+item('Поддержка','Вопросы и обращения',btn('Открыть','support','outline'))+btn('Выйти из аккаунта','logout','outline');
  wireActions();return;
 }
 const {data:app,error:ae}=await db.from('driver_applications').select('*').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(1).maybeSingle();
 if(ae)throw ae;
 if(!app||app.status!=='approved'){
  box.innerHTML='<div class="eyebrow">LADYGO · ВОДИТЕЛЬ</div><h2>Кабинет водителя</h2>'+messageBox(app?'Статус заявки: '+app.status+(app.review_note?' — '+app.review_note:''):'Аккаунт пока не одобрен как водитель. Отправьте анкету водителя из профиля пассажира или обратитесь в поддержку.')+item('Статус проверки',app?.status||'Заявка не найдена',app?.review_note?'<p>'+esc(app.review_note)+'</p>':'');return;
 }
 const [presence,offers,orders]=await Promise.all([
  db.from('driver_presence').select('is_online,updated_at').eq('driver_id',session.user.id).maybeSingle(),
  db.from('order_offers').select('id,order_id,expires_at,status').eq('driver_id',session.user.id).eq('status','pending').gt('expires_at',new Date().toISOString()).order('offered_at',{ascending:false}),
  db.from('orders').select('*').eq('driver_id',session.user.id).order('created_at',{ascending:false}).limit(100)
 ]);
 if(presence.error)throw presence.error;if(offers.error)throw offers.error;if(orders.error)throw orders.error;
 driverOnline=!!presence.data?.is_online&&Date.now()-new Date(presence.data.updated_at).getTime()<90000;
 const active=(orders.data||[]).filter(o=>['accepted','arrived','in_progress'].includes(o.status)),history=(orders.data||[]).filter(o=>['completed','cancelled','declined'].includes(o.status));
 const ids=(offers.data||[]).map(x=>x.order_id);let offered=[];
 if(ids.length){const q=await db.from('orders').select('*').in('id',ids);if(q.error)throw q.error;offered=(q.data||[]).map(o=>({...o,offer_id:offers.data.find(x=>x.order_id===o.id)?.id,offer_expires_at:offers.data.find(x=>x.order_id===o.id)?.expires_at}))}
 if(tab==='history'){box.innerHTML='<h2>История водителя</h2>'+(history.length?history.map(o=>orderCard(o)).join(''):'<div class="empty">История пуста</div>');return}
 if(tab==='orders'){box.innerHTML='<h2>Заказы</h2>'+(offered.length?offered.map(o=>item(o.pickup_address+' → '+o.destination_address,'Осталось '+Math.max(0,Math.ceil((new Date(o.offer_expires_at).getTime()-Date.now())/1000))+' сек.',btn('Принять заказ','accept','primary','data-id="'+o.id+'" data-price="'+Number(o.estimated_price_rub||o.price_rub||0)+'"')+' '+btn('Отклонить','decline','outline','data-id="'+o.id+'"'))).join(''):'<div class="empty">Новых предложений нет</div>')+(active.length?'<h3>Активные поездки</h3><div id="driver-map" class="mapbox"></div>'+active.map(o=>driverOrderCard(o)).join(''):'');wireActions();if(active[0])initDriverMap(active[0]);return}
 const completed24=(orders.data||[]).filter(o=>o.status==='completed'&&o.completed_at&&new Date(o.completed_at)>new Date(Date.now()-86400000));
 const earned24=completed24.reduce((sum,o)=>sum+Number(o.price_rub||0),0);
 box.innerHTML='<div class="driver-work-head"><div class="eyebrow">РАБОЧИЙ РАЗДЕЛ</div><h2>Панель водителя</h2><p>Предложения, активные поездки и история заказов.</p></div><div class="onlinebar"><div><strong>'+(driverOnline?'Вы на линии':'Вы не на линии')+'</strong><p class="muted">Для работы в браузере разрешите геолокацию. Не закрывайте страницу во время смены.</p></div>'+btn(driverOnline?'Завершить смену':'Выйти на линию','toggle-online',driverOnline?'outline':'primary')+'</div><div class="stats"><div><b>'+active.length+'</b><span>Активные</span></div><div><b>'+offered.length+'</b><span>Предложения</span></div><div><b>'+completed24.length+'</b><span>Завершено за 24 часа</span></div><div><b>'+money(earned24)+'</b><span>Заработок за 24 часа</span></div></div><h3>Активные поездки</h3>'+(active.length?'<div id="driver-map" class="mapbox"></div>'+active.map(o=>driverOrderCard(o)).join(''):'<div class="empty">Активных поездок нет</div>')+'<h3>Новые предложения</h3>'+(offered.length?offered.map(o=>item(o.pickup_address+' → '+o.destination_address,'Осталось '+Math.max(0,Math.ceil((new Date(o.offer_expires_at).getTime()-Date.now())/1000))+' сек.',btn('Принять заказ','accept','primary','data-id="'+o.id+'"')+' '+btn('Отклонить','decline','outline','data-id="'+o.id+'"'))).join(''):'<div class="empty">Предложений нет</div>');
 wireActions();if(active[0])initDriverMap(active[0]);
}
async function initDriverMap(order){
 try{const node=$('driver-map');if(!node)return;await ensureYandex();const lat=Number(order.pickup_lat),lng=Number(order.pickup_lng),toLat=Number(order.destination_lat),toLng=Number(order.destination_lng);const center=Number.isFinite(lat)&&Number.isFinite(lng)?[lat,lng]:[43.9,42.7];const m=new ymaps.Map(node,{center,zoom:12,controls:['zoomControl']},{suppressMapOpenBlock:true});const a=[lat,lng],b=[toLat,toLng];if(a.every(Number.isFinite))m.geoObjects.add(new ymaps.Placemark(a,{iconCaption:'Подача'},{preset:'islands#greenCircleDotIcon'}));if(b.every(Number.isFinite))m.geoObjects.add(new ymaps.Placemark(b,{iconCaption:'Назначение'},{preset:'islands#darkGreenCircleDotIcon'}));if(a.every(Number.isFinite)&&b.every(Number.isFinite))m.geoObjects.add(new ymaps.multiRouter.MultiRoute({referencePoints:[a,b],params:{routingMode:'auto',results:1}},{boundsAutoApply:true,routeActiveStrokeColor:'#176344',routeActiveStrokeWidth:5}));}catch(e){const node=$('driver-map');if(node)node.innerHTML=messageBox('Не удалось загрузить маршрут Яндекс Карт: '+e.message)}
}
function driverOrderCard(o){const next={accepted:['arrived','Отметить прибытие'],arrived:['in_progress','Начать поездку'],in_progress:['completed','Завершить поездку']}[o.status],target=o.status==='accepted'?['pickup_lat','pickup_lng']:['destination_lat','destination_lng'],lat=o[target[0]],lng=o[target[1]];return item(o.pickup_address+' → '+o.destination_address,stateNames[o.status]||o.status,o.status==='completed'?'<p>'+money(o.price_rub)+'</p>':(next?btn(next[1],'driver-status','primary','data-id="'+o.id+'" data-next="'+next[0]+'"'):'')+' '+btn('Открыть Яндекс Навигатор','navigate','outline','data-id="'+o.id+'" data-lat="'+lat+'" data-lng="'+lng+'"'))}
async function renderAdmin(box){if(tab==='support'){const {data,error}=await db.rpc('ladygo_admin_list_support_tickets');if(error)throw error;box.innerHTML='<h2>Обращения пользователей</h2>'+(data?.length?data.map(t=>item(t.subject,(t.sender_name||'Пользователь')+' · '+(t.sender_phone||'Телефон не указан')+' · '+(t.sender_email||'')+' · '+t.status,'<p>'+esc(t.message)+'</p><label>Ответ<input id="reply-'+t.id+'" value="'+esc(t.admin_reply||'')+'"></label><div class="actions-row">'+btn('В работе','ticket-progress','outline','data-id="'+t.id+'"')+btn('Закрыть с ответом','ticket-close','primary','data-id="'+t.id+'"')+'</div>')).join(''):'<div class="empty">Обращений нет</div>');wireActions();return}
if(tab==='applications'){const {data,error}=await db.from('driver_applications').select('*').order('created_at',{ascending:false}).limit(100);if(error)throw error;const prepared=await Promise.all((data||[]).map(async a=>{const [av,car]=await Promise.all([a.avatar_url?db.storage.from('ladygo-driver-media').createSignedUrl(a.avatar_url,3600):Promise.resolve({data:null}),a.vehicle_photo_url?db.storage.from('ladygo-driver-media').createSignedUrl(a.vehicle_photo_url,3600):Promise.resolve({data:null})]);return {...a,avatar_signed:av.data?.signedUrl||null,car_signed:car.data?.signedUrl||null}}));box.innerHTML='<h2>Заявки водителей</h2>'+(prepared.length?prepared.map(a=>item(a.full_name,a.phone+' · '+a.status+' · '+[a.vehicle_make,a.vehicle_model,a.vehicle_color,a.vehicle_plate,a.vehicle_year].filter(Boolean).join(' '),'<div class="admin-photos">'+(a.avatar_signed?'<img src="'+esc(a.avatar_signed)+'" alt="Фото водителя">':'')+(a.car_signed?'<img src="'+esc(a.car_signed)+'" alt="Фото автомобиля">':'')+'</div>'+(a.experience?'<p>Стаж: '+esc(a.experience)+'</p>':'')+(a.license_info?'<p>Документы: '+esc(a.license_info)+'</p>':'')+(a.status==='pending'?btn('Одобрить','approve','primary','data-id="'+a.id+'"')+' '+btn('Отклонить','reject','outline','data-id="'+a.id+'"'):'')+(a.review_note?'<p>'+esc(a.review_note)+'</p>':''))).join(''):'<div class="empty">Заявок нет</div>');wireActions();return}
if(tab==='drivers'){
 const {data,error}=await db.rpc('ladygo_admin_list_live_drivers');if(error)throw error;
 const ids=(data||[]).map(d=>d.driver_id).filter(Boolean);
 let trips=[],profiles=[];
 if(ids.length){const [tr,pr]=await Promise.all([db.from('orders').select('id,driver_id,passenger_id,pickup_address,destination_address,status,price_rub,estimated_price_rub,created_at,completed_at').in('driver_id',ids).order('created_at',{ascending:false}).limit(500),db.from('driver_profiles').select('driver_id,display_name,phone,avatar_url,vehicle_photo_url,vehicle_make,vehicle_model,vehicle_color,vehicle_plate,vehicle_year').in('driver_id',ids)]);if(tr.error)throw tr.error;if(pr.error)throw pr.error;trips=tr.data||[];profiles=pr.data||[]}
 const profileById=new Map(profiles.map(p=>[p.driver_id,p]));
 const cards=await Promise.all((data||[]).map(async d=>{
  const p=profileById.get(d.driver_id)||{},mine=trips.filter(o=>o.driver_id===d.driver_id);
  const [av,car]=await Promise.all([p.avatar_url?db.storage.from('ladygo-driver-media').createSignedUrl(p.avatar_url,3600):Promise.resolve({data:null}),p.vehicle_photo_url?db.storage.from('ladygo-driver-media').createSignedUrl(p.vehicle_photo_url,3600):Promise.resolve({data:null})]);
  const detail='<div class="admin-photos">'+(av.data?.signedUrl?'<img src="'+esc(av.data.signedUrl)+'" alt="Фото водителя">':'')+(car.data?.signedUrl?'<img src="'+esc(car.data.signedUrl)+'" alt="Фото автомобиля">':'')+'</div><p>Телефон: '+esc(p.phone||d.phone||'не указан')+'</p><p>Автомобиль: '+esc([p.vehicle_color||d.vehicle_color,p.vehicle_make||d.vehicle_make,p.vehicle_model||d.vehicle_model,p.vehicle_plate||d.vehicle_plate,p.vehicle_year||d.vehicle_year].filter(Boolean).join(' · ')||'не заполнен')+'</p><h3>История поездок ('+mine.length+')</h3>'+(mine.length?mine.map(o=>'<div class="item"><strong>'+esc(o.pickup_address||'')+' → '+esc(o.destination_address||'')+'</strong><span class="muted">'+esc(stateNames[o.status]||o.status)+' · '+new Date(o.created_at).toLocaleString('ru-RU')+'</span><p>'+esc(o.price_rub?money(o.price_rub):o.estimated_price_rub?money(o.estimated_price_rub):'Цена не указана')+'</p></div>').join(''):'<div class="empty">История пуста</div>');
  return item(d.full_name||p.display_name||'Водитель', (d.phone||p.phone||'Телефон не указан')+' · '+d.driver_status+' · '+[p.vehicle_make||d.vehicle_make,p.vehicle_model||d.vehicle_model].filter(Boolean).join(' '),detail+(d.driver_status==='frozen'?btn('Разморозить','unfreeze','outline','data-id="'+d.driver_id+'"'):btn('Заморозить на 24 часа','freeze','outline','data-id="'+d.driver_id+'"')));
 }));
 box.innerHTML='<h2>Водители и их смены</h2>'+(cards.length?cards.join(''):'<div class="empty">Водителей нет</div>');wireActions();return;
}
if(tab==='orders'){const {data,error}=await db.from('orders').select('id,pickup_address,destination_address,status,price_rub,estimated_price_rub,created_at,driver_id,passenger_id').order('created_at',{ascending:false}).limit(150);if(error)throw error;box.innerHTML='<h2>Поездки</h2>'+(data?.length?data.map(o=>orderCard(o,true)).join(''):'<div class="empty">Поездок нет</div>');return}
if(tab==='admins'){const {data,error}=await db.rpc('ladygo_list_admins');if(error)throw error;box.innerHTML='<h2>Администраторы</h2>'+(data||[]).map(a=>item(a.email,a.is_super_admin?'Главный администратор':'Администратор')).join('')+'<form id="admin-form"><label>Email пользователя<input id="admin-email" type="email" required></label><div class="actions-row"><button class="primary">Назначить администратором</button></div></form>';$('admin-form').onsubmit=async e=>{e.preventDefault();const {error}=await db.rpc('ladygo_set_admin_by_email',{target_email:$('admin-email').value.trim(),grant_access:true});if(error)return alert(error.message);await render()};return}
const now=new Date(),period=window.ladygoAdminPeriod||'24h',days=period==='7d'?7:period==='30d'?30:period==='all'?366:1,start=period==='all'?new Date('2000-01-01T00:00:00Z'):new Date(now.getTime()-days*86400000);const {data,error}=await db.rpc('ladygo_admin_report',{p_start:start.toISOString(),p_end:now.toISOString()});if(error)throw error;box.innerHTML='<div class="row-between"><h2>Обзор</h2><select id="admin-period"><option value="24h" '+(period==='24h'?'selected':'')+'>24 часа</option><option value="7d" '+(period==='7d'?'selected':'')+'>Неделя</option><option value="30d" '+(period==='30d'?'selected':'')+'>Месяц</option><option value="all" '+(period==='all'?'selected':'')+'>Всё время</option></select></div><div class="stats"><div><b>'+Number(data?.orders?.total||0)+'</b><span>Заказов</span></div><div><b>'+Number(data?.orders?.completed||0)+'</b><span>Завершено</span></div><div><b>'+money(data?.revenue_rub||0)+'</b><span>Оборот</span></div><div><b>'+Number(data?.drivers_on_line||0)+'</b><span>На линии</span></div></div>'+messageBox('Отменено: '+Number(data?.orders?.cancelled||0)+' · В работе: '+Number(data?.orders?.in_progress||0)+' · Водителей заморожено: '+Number(data?.drivers_frozen||0));$('admin-period').onchange=e=>{window.ladygoAdminPeriod=e.target.value;render()}}
function wireActions(){$('content').querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>handleAction(b.dataset.action,b.dataset.id,b.dataset))}
async function handleAction(action,id,ds={}){try{if(action==='cancel'){if(!confirm('Отменить поездку?'))return;const {error}=await db.rpc('ladygo_cancel_my_order',{p_order_id:id});if(error)throw error;return render()}
if(action==='accept'){const price=Number(ds.price);if(!Number.isFinite(price)||price<=0)throw Error('Для заказа не рассчитана подтверждённая стоимость.');const {error}=await db.rpc('ladygo_accept_order',{p_order_id:id,p_price:price});if(error)throw error;return render()}
if(action==='decline'){const {error}=await db.rpc('ladygo_decline_order',{p_order_id:id});if(error)throw error;return render()}
if(action==='driver-status'){const patch={status:ds.next};if(ds.next==='arrived')patch.arrived_at=new Date().toISOString();if(ds.next==='in_progress')patch.started_at=new Date().toISOString();if(ds.next==='completed')patch.completed_at=new Date().toISOString();const {error}=await db.from('orders').update(patch).eq('id',id).eq('driver_id',session.user.id);if(error)throw error;return render()}
if(action==='navigate'){const lat=ds.lat,lng=ds.lng;if(lat&&lng)window.open('https://yandex.ru/maps/?rtext=~'+lat+','+lng+'&rtt=auto','_blank','noopener');return}
if(action==='toggle-online')return toggleOnline();
if(action==='locate')return locateMe();
if(action==='refresh')return refresh();
if(action==='go-apply'){tab='apply';return render()}
if(action==='logout'){if(channel)db.removeChannel(channel);if(gpsWatch!==null)navigator.geolocation.clearWatch(gpsWatch);await db.auth.signOut();location.reload();return}
if(action==='notifications'){tab='notifications';return render()}
if(action==='notifications-read-all'){const {error}=await db.from('notifications').update({read_at:new Date().toISOString()}).eq('user_id',session.user.id).is('read_at',null);if(error)throw error;return render()}
if(action==='quote')return calculateQuote();
if(action==='approve'||action==='reject'){const {error}=await db.from('driver_applications').update({status:action==='approve'?'approved':'rejected',reviewed_by:session.user.id,reviewed_at:new Date().toISOString()}).eq('id',id).eq('status','pending');if(error)throw error;return render()}
if(action==='freeze'){const {error}=await db.rpc('ladygo_admin_freeze_driver',{p_driver_id:id,p_duration_hours:24,p_reason:'Решение администратора'});if(error)throw error;return render()}
if(action==='unfreeze'){const {error}=await db.rpc('ladygo_admin_unfreeze_driver',{p_driver_id:id});if(error)throw error;return render()}
if(action==='ticket-progress'||action==='ticket-close'){const reply=$('reply-'+id)?.value||null;const {error}=await db.rpc('ladygo_admin_update_support_ticket',{p_ticket_id:id,p_status:action==='ticket-close'?'resolved':'in_progress',p_admin_reply:reply});if(error)throw error;return render()}
if(action==='install'){alert('В меню браузера выберите «Добавить на главный экран».');return}
}catch(e){alert(e.message||'Операция не выполнена');}}
async function toggleOnline(){if(driverOnline){if(gpsWatch!==null){navigator.geolocation.clearWatch(gpsWatch);gpsWatch=null}const {error}=await db.rpc('ladygo_driver_heartbeat',{p_is_online:false,p_latitude:null,p_longitude:null,p_heading:null});if(error)throw error;driverOnline=false;return render()}if(!navigator.geolocation)throw Error('Геолокация не поддерживается браузером');navigator.geolocation.getCurrentPosition(async pos=>{try{const {error}=await db.rpc('ladygo_driver_heartbeat',{p_is_online:true,p_latitude:pos.coords.latitude,p_longitude:pos.coords.longitude,p_heading:pos.coords.heading});if(error)throw error;driverOnline=true;gpsWatch=navigator.geolocation.watchPosition(async p=>{await db.rpc('ladygo_driver_heartbeat',{p_is_online:true,p_latitude:p.coords.latitude,p_longitude:p.coords.longitude,p_heading:p.coords.heading})},e=>console.warn(e),{enableHighAccuracy:true,maximumAge:5000,timeout:15000});await render()}catch(e){alert(e.message)}},e=>alert('Не удалось получить геолокацию: '+e.message),{enableHighAccuracy:true,timeout:15000})}
async function yandexRequest(path,params={}){
 const query=new URLSearchParams(params);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),13000);
 try{
  const response=await fetch(SUPABASE_URL+'/yandex/'+path+'?'+query.toString(),{
   method:'GET',mode:'cors',cache:'no-store',signal:controller.signal,
   headers:{Accept:'application/json','x-client-info':'ladygo-web-yandex/1.0'}
  });
  const payload=await response.json().catch(()=>({error:'Яндекс вернул некорректный ответ.'}));
  if(!response.ok||payload?.error)throw new Error(payload?.error||('Ошибка Яндекс API: HTTP '+response.status));
  return payload;
 }catch(error){
  if(error.name==='AbortError')throw new Error('Яндекс Карты не ответили за 13 секунд. Повторите попытку.');
  if(error instanceof TypeError||/failed to fetch|networkerror|load failed/i.test(error.message||''))throw new Error('Не удалось связаться с сервером геокодирования LadyGo. Проверьте соединение.');
  throw error;
 }finally{clearTimeout(timer)}
}
async function locateMe(){
 const field=$('pickup-address'),message=$('booking-message'),button=$('content')?.querySelector('[data-action="locate"]');
 if(!field)throw Error('Форма заказа не открыта.');
 if(!navigator.geolocation)throw Error('Этот браузер не поддерживает геолокацию.');
 if(!window.isSecureContext)throw Error('Геолокация доступна только на защищённом HTTPS-сайте.');
 const original=field.value;field.disabled=true;if(button){button.disabled=true;button.textContent='Определяем…'}if(message)message.textContent='Получаем координаты GPS…';
 try{
  const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,maximumAge:0,timeout:25000}));
  const lat=Number(pos.coords.latitude),lng=Number(pos.coords.longitude);
  if(!Number.isFinite(lat)||!Number.isFinite(lng))throw Error('Телефон не вернул корректные координаты.');
  pickup={latitude:lat,longitude:lng};quote=null;
  field.value='Определяем адрес…';
  try{
   const found=await yandexRequest('geocode',{lat:String(lat),lng:String(lng)});
   field.value=found.label||'Моё местоположение';
   if(message)message.textContent='Местоположение определено.';
  }catch(geoError){
   field.value='Моё местоположение';
   if(message)message.textContent='Местоположение определено по GPS. Название улицы сейчас недоступно, но точные координаты сохранены — расчёт можно выполнить.';
  }
  drawMap();if(map)map.setCenter([lat,lng],16,{duration:250});
  const q=$('quote-result');if(q)q.innerHTML='';
  return true;
 }catch(e){
  field.value=original;
  const reason=e.code===1?'Доступ к геолокации запрещён. Разрешите местоположение для сайта в настройках браузера.':e.code===2?'GPS не смог определить координаты. Включите геолокацию и попробуйте ещё раз.':e.code===3?'Истекло время ожидания GPS. Включите геолокацию и повторите попытку.':(e.message||'Не удалось определить местоположение.');
  if(message)message.textContent=reason;throw Error(reason);
 }finally{field.disabled=false;if(button){button.disabled=false;button.textContent='Моё местоположение'}}
}
function suggestionBox(id){let node=$(id+'-suggestions');if(!node){node=document.createElement('div');node.id=id+'-suggestions';node.className='address-suggestions';$(id).parentElement.appendChild(node)}return node}
function closeSuggestions(except){document.querySelectorAll('.address-suggestions').forEach(n=>{if(n.id!==except)n.hidden=true})}
async function chooseAddress(id,row){
 const input=$(id),box=suggestionBox(id);
 box.hidden=true;input.value=row.label;
 let point=row.latitude!=null&&row.longitude!=null?row:null;
 if(!point){
  const found=await yandexRequest('geocode',{text:row.label});
  point=found;
 }
 const selected={latitude:Number(point.latitude),longitude:Number(point.longitude)};
 if(!Number.isFinite(selected.latitude)||!Number.isFinite(selected.longitude))throw Error('Яндекс не вернул координаты выбранного адреса.');
 if(id==='pickup-address')pickup=selected;else destination=selected;
 input.value=point.label||row.label;quote=null;
 const qr=$('quote-result');if(qr)qr.innerHTML='';
 drawMap();if(map)map.setCenter([selected.latitude,selected.longitude],16,{duration:250});
 const message=$('booking-message');if(message)message.textContent='Адрес выбран.';
}
async function showSuggestions(id){
 const input=$(id),value=input.value.trim(),box=suggestionBox(id),seq=++suggestSeq;
 box.hidden=false;
 if(value.length<2){box.innerHTML='<div class="suggestion-hint">Введите не менее двух символов — покажем адреса Яндекс Карт.</div>';return}
 box.innerHTML='<div class="suggestion-hint">Ищем адреса…</div>';
 try{
  const data=await yandexRequest('suggest',{text:value});
  if(seq!==suggestSeq||document.activeElement!==input)return;
  const rows=Array.isArray(data.results)?data.results:[];
  box.innerHTML='';
  rows.forEach(row=>{
   const option=document.createElement('button');option.type='button';option.className='address-suggestion';
   option.innerHTML='<strong>'+esc(row.label)+'</strong>'+(row.detail&&row.detail!==row.label?'<small>'+esc(row.detail)+'</small>':'');
   option.addEventListener('pointerdown',e=>e.preventDefault());
   option.addEventListener('click',async()=>{
    try{await chooseAddress(id,row)}
    catch(error){box.hidden=false;box.innerHTML='<div class="suggestion-hint suggestion-error">'+esc(error.message)+'</div>'}
   });
   box.appendChild(option);
  });
  if(!rows.length)box.innerHTML='<div class="suggestion-hint">Адрес не найден. Уточните улицу, город или номер дома.</div>';
 }catch(error){
  if(seq!==suggestSeq)return;
  const invalidKey=/invalid api key|ключ.*недейств|403/i.test(error.message||'');const hint=invalidKey?'Яндекс отклонил ключ Геосаджеста/Геокодера (403). Для автоматических подсказок нужны отдельные активные ключи этих сервисов. Пока можно выбрать точку на карте.':(error.message||'Не удалось загрузить подсказки Яндекс Карт.');box.innerHTML='<div class="suggestion-hint suggestion-error">'+esc(hint)+'</div><button type="button" class="address-map-fallback">Выбрать точку на карте</button>';
  box.querySelector('.address-map-fallback')?.addEventListener('pointerdown',e=>e.preventDefault());
  box.querySelector('.address-map-fallback')?.addEventListener('click',()=>{
   mapPickTarget=id;box.hidden=true;
   const msg=$('booking-message');if(msg)msg.textContent=id==='pickup-address'?'Нажмите на карту в месте подачи.':'Нажмите на карте в месте назначения.';
   $('map')?.scrollIntoView({behavior:'smooth',block:'center'});
  });
 }
}
function bindAddressInput(id){
 const input=$(id);if(!input||input.dataset.suggestBound==='1')return;input.dataset.suggestBound='1';
 const box=suggestionBox(id);box.hidden=true;input.setAttribute('autocomplete','off');input.setAttribute('aria-autocomplete','list');
 input.addEventListener('focus',()=>{closeSuggestions(id+'-suggestions');showSuggestions(id)});
 input.addEventListener('click',()=>{if(box.hidden)showSuggestions(id)});
 input.addEventListener('input',()=>{
  if(id==='pickup-address')pickup=null;else destination=null;
  quote=null;const qr=$('quote-result');if(qr)qr.innerHTML='';
  clearTimeout(suggestTimer);suggestTimer=setTimeout(()=>showSuggestions(id),320);
 });
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'){box.hidden=true;return}
  if(e.key==='Enter'&&!box.hidden){const first=box.querySelector('button');if(first){e.preventDefault();first.click()}}
 });
 input.addEventListener('blur',()=>setTimeout(()=>{box.hidden=true},220));
}
async function initYandexMap(){
 const node=$('map');if(!node)return;
 // Address search and GPS geocoding use the server-side Yandex proxy; bind them
 // before loading the visual JS map so a map script error cannot disable booking.
 bindAddressInput('pickup-address');bindAddressInput('destination-address');
 try{
  const api=await ensureYandex();
  map=new api.Map(node,{center:[43.9,42.7],zoom:11,controls:['zoomControl']},{suppressMapOpenBlock:true});
  map.events.add('click',async e=>{
   const coords=e.get('coords'),lat=Number(coords?.[0]),lng=Number(coords?.[1]);
   if(!Number.isFinite(lat)||!Number.isFinite(lng))return;
   const fieldId=mapPickTarget||( !pickup?'pickup-address':(!destination?'destination-address':'pickup-address'));
   const field=$(fieldId);if(!field)return;
   const point={latitude:lat,longitude:lng};
   if(fieldId==='pickup-address')pickup=point;else destination=point;
   const currentText=field.value.trim();
   field.value=currentText&&currentText!=='Определяем адрес…'?currentText:'Точка на карте '+lat.toFixed(5)+', '+lng.toFixed(5);
   mapPickTarget=null;quote=null;
   const qr=$('quote-result');if(qr)qr.innerHTML='';
   const msg=$('booking-message');if(msg)msg.textContent='Точка выбрана на карте. Координаты сохранены.';
   drawMap();
  });
 }catch(e){
  const msg=$('booking-message');if(msg)msg.textContent='Не удалось открыть карту Яндекс: '+(e.message||'ошибка загрузки API');
 }
}
async function resolveAddress(id,quiet=false){
 const input=$(id),val=input?.value.trim();if(!val)return false;
 try{
  const found=await yandexRequest('geocode',{text:val});
  const point={latitude:Number(found.latitude),longitude:Number(found.longitude)};
  if(!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude))throw Error('Яндекс не вернул координаты адреса.');
  if(id==='pickup-address')pickup=point;else destination=point;
  input.value=found.label||val;drawMap();return true;
 }catch(error){
  if(!quiet)throw Error('Не удалось найти адрес через Яндекс Карты: '+error.message+' Выберите точку на карте.');
  return false
 }
}
function drawMap(){if(!map)return;map.geoObjects.removeAll();if(pickup)map.geoObjects.add(new ymaps.Placemark([pickup.latitude,pickup.longitude],{iconCaption:'Подача'},{preset:'islands#greenCircleDotIcon'}));if(destination)map.geoObjects.add(new ymaps.Placemark([destination.latitude,destination.longitude],{iconCaption:'Назначение'},{preset:'islands#darkGreenCircleDotIcon'}));if(pickup&&destination){routeLine=new ymaps.multiRouter.MultiRoute({referencePoints:[[pickup.latitude,pickup.longitude],[destination.latitude,destination.longitude]],params:{routingMode:'auto',results:1}},{boundsAutoApply:true,routeActiveStrokeColor:'#176344',routeActiveStrokeWidth:5});map.geoObjects.add(routeLine)}}
async function calculateQuote(){const a=$('pickup-address').value.trim(),b=$('destination-address').value.trim();if(!a||!b)throw Error('Укажите адреса подачи и назначения');const activeRows=await loadPassengerOrders();if(activeRows.some(o=>['new','accepted','arrived','in_progress'].includes(o.status)))throw Error('У вас уже есть активный заказ. Сначала завершите или отмените его.');if(!pickup)await resolveAddress('pickup-address');if(!destination)await resolveAddress('destination-address');if(!pickup||!destination)throw Error('Для обоих адресов выберите подсказку Яндекса или точку непосредственно на карте.');$('quote-result').innerHTML='<p>Рассчитываем маршрут и стоимость…</p>';const {data,error}=await db.functions.invoke('pricing-service',{body:{action:'quote',city_id:'kislovodsk',tariff_id:document.querySelector('input[name="tariff"]:checked')?.value||'economy',points:[pickup,destination],route_stops:[]}});if(error)throw error;if(data?.error)throw Error(data.error);quote=data;$('quote-result').innerHTML='<div class="fare"><span>Предварительная стоимость</span><strong>'+money(data.amount_rub)+'</strong><small>'+esc(data.breakdown?.route_km||'—')+' км · '+esc(data.breakdown?.route_min||'—')+' мин · расчёт действует 4 минуты</small></div>'+btn('Подтвердить заказ','create-order','primary');$('content').querySelector('[data-action="create-order"]').onclick=createOrder}
async function createOrder(){if(!quote?.price_token)throw Error('Сначала рассчитайте стоимость');const scheduled=$('scheduled')?.value?new Date($('scheduled').value).toISOString():null;if(scheduled){const dt=new Date(scheduled),now=new Date();if(dt<new Date(now.getTime()+30*60000)||dt>new Date(now.getTime()+3*86400000))throw Error('Предзаказ доступен минимум за 30 минут и максимум за 3 дня.')}const {data,error}=await db.functions.invoke('pricing-service',{body:{action:'create_order',price_token:quote.price_token,pickup_address:$('pickup-address').value,destination_address:$('destination-address').value,pickup_lat:pickup.latitude,pickup_lng:pickup.longitude,destination_lat:destination.latitude,destination_lng:destination.longitude,payment_method:$('payment').value,passenger_phone:$('passenger-phone').value,scheduled_at:scheduled}});if(error)throw error;if(data?.error)throw Error(data.error);if(!data?.order?.id)throw Error('Сервер не подтвердил создание заказа');alert('Заказ создан. Ищем водителя.');tab='orders';await render()}
$('toggle-register').onclick=()=>{registerMode=!registerMode;$('name-wrap').hidden=!registerMode;$('full-name').required=registerMode;$('login').textContent=registerMode?'Зарегистрироваться':'Войти';$('toggle-register').textContent=registerMode?'У меня уже есть аккаунт':'Создать аккаунт';$('forgot').hidden=registerMode;status(registerMode?'Создайте аккаунт пассажира LadyGo.':'')};
$('auth-form').addEventListener('submit',async e=>{
 e.preventDefault();const button=$('login');button.disabled=true;
 status('Проверяем соединение с сервером LadyGo…');
 try{
  await verifyAuthGateway();
  status(registerMode?'Соединение установлено. Создаём аккаунт…':'Соединение установлено. Выполняется вход…');
  const email=phoneEmail($('identity').value),password=$('password').value;
  const result=registerMode
   ?await db.auth.signUp({email,password,options:{data:{phone:$('identity').value.replace(/\D/g,''),full_name:$('full-name').value.trim()}}})
   :await db.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  if(registerMode&&!result.data.session){status('Аккаунт создан. Для завершения регистрации проверьте способ подтверждения аккаунта.');return}
  if(result.data.session)await enter(result.data.session);
 }catch(error){
  console.error('LadyGo auth request failed:',error);
  status(authErrorMessage(error));
 }finally{button.disabled=false}
});
$('forgot').onclick=async()=>{const v=$('identity').value.trim();if(!v.includes('@'))return status('Для восстановления введите email, привязанный к аккаунту.');const {error}=await db.auth.resetPasswordForEmail(v,{redirectTo:location.origin+'/app/'});status(error?error.message:'Если аккаунт существует, ссылка отправлена на почту.')};
$('logout').onclick=async()=>{if(channel)db.removeChannel(channel);if(gpsWatch!==null)navigator.geolocation.clearWatch(gpsWatch);await db.auth.signOut();location.reload()};
db.auth.onAuthStateChange((_event,s)=>{if(s&&!session)enter(s)});
start().catch(e=>{status(e.message);$('connection').textContent='Ошибка подключения'});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/app/sw.js').catch(()=>{}));