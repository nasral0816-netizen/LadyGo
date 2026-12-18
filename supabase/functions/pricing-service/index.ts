import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.0";
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods":"POST, OPTIONS" };
const json = (body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const n=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;

// Server-authoritative routing through the public OSRM demo endpoint.
// No paid Yandex Router API key is required. Keep requests bounded and validate
// every response; the public demo is best-effort and rate-limited, not an SLA.
const routeApiError = (message:string,status:number) => Object.assign(new Error(message),{status});
async function getRoadRoute(points:any[]) {
  const validPoint=(point:any)=>point && Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude))
    && Math.abs(Number(point.latitude))<=90 && Math.abs(Number(point.longitude))<=180;
  if(!Array.isArray(points)||points.length<2||points.length>50||!points.every(validPoint))
    throw routeApiError("Укажи от двух до пятидесяти корректных точек маршрута.",400);

  const coordinatePath=points.map((point:any)=>Number(point.longitude)+","+Number(point.latitude)).join(";");
  const params=new URLSearchParams({overview:"full",geometries:"geojson",steps:"false",alternatives:"false"});
  let response:Response;
  try {
    response=await fetch("https://router.project-osrm.org/route/v1/driving/"+coordinatePath+"?"+params.toString(),{
      method:"GET",
      headers:{"Accept":"application/json","User-Agent":"LadyGo/2.0 (https://ladygo-download.onrender.com)"},
      signal:AbortSignal.timeout(15000)
    });
  } catch {
    throw routeApiError("Бесплатный сервис построения маршрута временно недоступен. Повторите попытку.",502);
  }
  if(!response.ok) {
    console.error("OSRM routing returned HTTP",response.status);
    throw routeApiError("Не удалось получить автомобильный маршрут. Повторите попытку позже.",502);
  }
  const payload:any=await response.json().catch(()=>null);
  if(payload?.code!=="Ok"||!Array.isArray(payload?.routes)||!payload.routes.length)
    throw routeApiError("Не удалось построить автомобильный маршрут для выбранных адресов.",422);

  const selected=payload.routes[0];
  const distance=n(selected?.distance),duration=n(selected?.duration);
  const rawCoordinates=Array.isArray(selected?.geometry?.coordinates)?selected.geometry.coordinates:[];
  const coordinates=rawCoordinates.filter((point:any)=>Array.isArray(point)&&point.length>=2)
    .map((point:any)=>[Number(point[0]),Number(point[1])])
    .filter((point:number[])=>Number.isFinite(point[0])&&Number.isFinite(point[1])
      &&Math.abs(point[0])<=180&&Math.abs(point[1])<=90);
  if(!Number.isFinite(distance)||distance<30||distance>10000000
    ||!Number.isFinite(duration)||duration<20||duration>604800||coordinates.length<2)
    throw routeApiError("Сервис маршрутизации вернул неполные данные автомобильного маршрута.",422);

  const toRad=(value:number)=>value*Math.PI/180;
  const haversine=(a:any,b:any)=>{
    const dLat=toRad(Number(b.latitude)-Number(a.latitude)),dLon=toRad(Number(b.longitude)-Number(a.longitude));
    const h=Math.sin(dLat/2)**2+Math.cos(toRad(Number(a.latitude)))*Math.cos(toRad(Number(b.latitude)))*Math.sin(dLon/2)**2;
    return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
  };
  const first={latitude:coordinates[0][1],longitude:coordinates[0][0]};
  const last={latitude:coordinates[coordinates.length-1][1],longitude:coordinates[coordinates.length-1][0]};
  if(haversine(first,points[0])>1500||haversine(last,points[points.length-1])>1500)
    throw routeApiError("Построенный маршрут не совпадает с выбранными точками отправления и назначения.",422);
  const direct=haversine(points[0],points[points.length-1]);
  if(distance<direct*0.9||distance>direct*8+1000)
    throw routeApiError("Расстояние маршрута не соответствует выбранным адресам.",422);

  const maxGeometryPoints=500;
  const geometry=coordinates.length>maxGeometryPoints
    ? coordinates.filter((_:number[],index:number)=>index===0||index===coordinates.length-1
      ||index%(Math.ceil(coordinates.length/maxGeometryPoints))===0)
    : coordinates;
  return {distance,duration,estimated:false,coordinates:geometry,hasTolls:false};
}

Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"POST required"},405);
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return json({error:"Требуется авторизация."},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}});
 const {data:who,error:authErr}=await userClient.auth.getUser();
 if(authErr||!who.user)return json({error:"Сессия недействительна."},401);
 const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const body=await req.json();
  const action=String(body.action||"quote");
  if(action==="recalculate_wait"){
    const {data:order,error:orderError}=await db.from("orders").select("*")
      .eq("id",String(body.order_id||"")).eq("driver_id",who.user.id).maybeSingle();
    if(orderError||!order||order.status!=="arrived"||!order.arrived_at)
      return json({error:"Пересчёт ожидания доступен назначенному водителю после прибытия."},403);
    const previousBreakdown=order.pricing_breakdown&&typeof order.pricing_breakdown==="object"?order.pricing_breakdown:{};
    const orderTariffId=String(order.tariff_id||"economy");
    const pricingTariffId=(orderTariffId==="comfort"||orderTariffId==="comfort_plus")?"economy":orderTariffId;
    const cityId=String(previousBreakdown.city_id||"russia_default");
    let {data:waitingConfig,error:waitingConfigError}=await db.from("city_tariff_configs")
      .select("free_wait_min,wait_per_min_rub").eq("city_id",cityId).eq("tariff_id",pricingTariffId).eq("active",true).maybeSingle();
    if(waitingConfigError)throw waitingConfigError;
    if(!waitingConfig&&cityId!=="russia_default"){
      const fallback=await db.from("city_tariff_configs").select("free_wait_min,wait_per_min_rub")
        .eq("city_id","russia_default").eq("tariff_id",pricingTariffId).eq("active",true).maybeSingle();
      if(fallback.error)throw fallback.error;
      waitingConfig=fallback.data;
    }
    const freeWaitMinutes=waitingConfig?n(waitingConfig.free_wait_min):2;
    const ratePerMinute=waitingConfig?n(waitingConfig.wait_per_min_rub):7;
    const elapsedMinutes=Math.max(0,(Date.now()-new Date(order.arrived_at).getTime())/60000);
    const waitCost=Math.ceil(Math.max(0,elapsedMinutes-freeWaitMinutes))*ratePerMinute;
    const previousWaitCost=n(previousBreakdown.wait_cost);
    const originalTotal=n(previousBreakdown.total??order.price_rub??order.estimated_price_rub);
    const fareBeforeWaiting=Math.max(0,Math.round(originalTotal-previousWaitCost));
    const total=fareBeforeWaiting+waitCost;
    const updatedBreakdown={...previousBreakdown,free_wait_min:freeWaitMinutes,wait_minutes:+elapsedMinutes.toFixed(2),wait_cost:waitCost,total};
    const {error:updateError}=await db.from("orders").update({
      price_rub:total,estimated_price_rub:total,pricing_breakdown:updatedBreakdown
    }).eq("id",order.id).eq("driver_id",who.user.id);
    if(updateError)throw updateError;
    return json({ok:true,status:"wait_adjusted"});
  }
  const requestedCity=String(body.city_id||"russia_default");
  const tariffId=String(body.tariff_id||"economy");
  const pricingTariffId=(tariffId==="comfort"||tariffId==="comfort_plus")?"economy":tariffId;
  const points=Array.isArray(body.points)?body.points:[];
  if(action==="quote"){
     const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",who.user.id).maybeSingle();
     if(profileError)throw profileError;
     if(profile?.role==="driver"){
       const [pendingOffer,activeTrip]=await Promise.all([
         db.from("order_offers").select("id").eq("driver_id",who.user.id).eq("status","pending")
           .gt("expires_at",new Date().toISOString()).limit(1).maybeSingle(),
         db.from("orders").select("id").eq("driver_id",who.user.id)
           .in("status",["accepted","arrived","in_progress"]).limit(1).maybeSingle()
       ]);
       if(pendingOffer.error)throw pendingOffer.error;
       if(activeTrip.error)throw activeTrip.error;
       if(pendingOffer.data||activeTrip.data){
         return json({error:"Расчёт стоимости недоступен водителю до завершения назначенного заказа."},403);
       }
     }
   }
   if(action==="create_order"){
    let quoteId=String(body.price_token??"");
    const pickup={latitude:Number(body.pickup_lat),longitude:Number(body.pickup_lng)};
    const destination={latitude:Number(body.destination_lat),longitude:Number(body.destination_lng)};
    const pickupAddress=String(body.pickup_address??"").trim();
    const destinationAddress=String(body.destination_address??"").trim();
    const paymentMethod=body.payment_method==="transfer_to_driver"?"transfer_to_driver":"cash";
    const passengerPhone=String(body.passenger_phone??"").trim();
    const scheduledMillis=body.scheduled_at==null?null:Date.parse(String(body.scheduled_at));
    if(body.scheduled_at!=null&&(scheduledMillis===null||!Number.isFinite(scheduledMillis)||scheduledMillis<Date.now()+30*60*1000||scheduledMillis>Date.now()+3*24*60*60*1000))return json({error:"Предзаказ доступен минимум за 30 минут и максимум за 3 дня."},400);
    const validPoint=(p:any)=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&p.latitude>=-90&&p.latitude<=90&&p.longitude>=-180&&p.longitude<=180;
    const {data:profile,error:profileError}=await db.from("profiles").select("role").eq("id",who.user.id).maybeSingle();
    if(profileError)throw profileError;
    if(profile?.role!=="passenger" && profile?.role!=="driver" && profile?.role!=="admin")return json({error:"Этот аккаунт не может создавать поездки."},403);
    if(profile?.role==="driver"){
       const [pendingOffer,activeTrip]=await Promise.all([
         db.from("order_offers").select("id").eq("driver_id",who.user.id).eq("status","pending")
           .gt("expires_at",new Date().toISOString()).limit(1).maybeSingle(),
         db.from("orders").select("id").eq("driver_id",who.user.id)
           .in("status",["accepted","arrived","in_progress"]).limit(1).maybeSingle()
       ]);
       if(pendingOffer.error)throw pendingOffer.error;
       if(activeTrip.error)throw activeTrip.error;
       if(pendingOffer.data||activeTrip.data){
         return json({error:"У вас уже есть активное назначение водителя. Завершите текущую поездку, прежде чем создавать новый заказ."},409);
       }
     }
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(quoteId))return json({error:"Некорректная фиксация цены."},400);
    if(!validPoint(pickup)||!validPoint(destination)||pickupAddress.length<2||destinationAddress.length<2)return json({error:"Укажи корректные адреса и точки маршрута."},400);
    const {data:existing,error:existingError}=await userClient.from("orders").select("*").eq("passenger_id",who.user.id).in("status",["new","accepted","arrived","in_progress"]).maybeSingle();
    if(existingError)throw existingError;
    if(existing)return json({order:existing});
    let {data:quote,error:quoteError}=await userClient.from("price_quotes")
      .select("id,city_id,tariff_id,route_km,route_min,amount_rub,breakdown,expires_at,consumed_at,pickup_lat,pickup_lng,destination_lat,destination_lng")
      .eq("id",quoteId).eq("passenger_id",who.user.id).maybeSingle();
    if(quoteError)throw quoteError;
    if(!quote)return json({error:"Расчёт цены не найден. Построй маршрут заново."},409);
    if(quote.breakdown?.route_estimated === true){
      return json({error:"Точный автомобильный маршрут временно недоступен. Заказ по приблизительной цене не отправлен; попробуй рассчитать маршрут позже."},503);
    }

    // If the passenger cancelled the order created from this quote and taps
    // Order again, issue a fresh 4-minute token for the exact same validated
    // route/amount. This prevents a consumed quote from masquerading as a
    // network failure. Only the quote owner can renew it, and only shortly
    // after cancelling the corresponding order.
    if(quote.consumed_at || new Date(quote.expires_at).getTime()<=Date.now()){
      const {data:cancelledOrder,error:cancelledOrderError}=await db.from("orders")
        .select("id,cancelled_at,status")
        .eq("passenger_id",who.user.id)
        .eq("price_quote_id",quoteId)
        .eq("status","cancelled")
        .order("cancelled_at",{ascending:false})
        .limit(1)
        .maybeSingle();
      if(cancelledOrderError)throw cancelledOrderError;
      const cancelledAt=cancelledOrder?.cancelled_at ? new Date(cancelledOrder.cancelled_at).getTime() : 0;
      if(!cancelledOrder || !cancelledAt || Date.now()-cancelledAt>30*60*1000){
        return json({error:"Price quote expired or already used. Recalculate the route and try again."},409);
      }
      const {data:renewedQuote,error:renewError}=await db.from("price_quotes").insert({
        passenger_id:who.user.id,
        city_id:quote.city_id,
        tariff_id:quote.tariff_id,
        route_km:quote.route_km,
        route_min:quote.route_min,
        amount_rub:quote.amount_rub,
        pickup_lat:quote.pickup_lat,
        pickup_lng:quote.pickup_lng,
        destination_lat:quote.destination_lat,
        destination_lng:quote.destination_lng,
        breakdown:quote.breakdown,
        expires_at:new Date(Date.now()+240000).toISOString()
      }).select("id,city_id,tariff_id,route_km,route_min,amount_rub,breakdown,expires_at,consumed_at,pickup_lat,pickup_lng,destination_lat,destination_lng").single();
      if(renewError)throw renewError;
      quote=renewedQuote;
      quoteId=renewedQuote.id;
    }
    const routeMatchesQuote = quote.pickup_lat != null && quote.pickup_lng != null
      && quote.destination_lat != null && quote.destination_lng != null
      && Math.abs(Number(quote.pickup_lat)-pickup.latitude)<=0.00001
      && Math.abs(Number(quote.pickup_lng)-pickup.longitude)<=0.00001
      && Math.abs(Number(quote.destination_lat)-destination.latitude)<=0.00001
      && Math.abs(Number(quote.destination_lng)-destination.longitude)<=0.00001;
    if(!routeMatchesQuote)return json({error:"Маршрут изменился после расчёта цены. Построй маршрут заново."},409);
    // Keep auth.uid() available to the quote-validation trigger. The SECURITY DEFINER
    // RPC performs strict ownership/role/route checks and inserts atomically without broadening RLS.
    const {data:order,error:insertError}=await userClient.rpc("ladygo_create_order_from_quote",{
      p_pickup_address:pickupAddress,
      p_destination_address:destinationAddress,
      p_pickup_lat:pickup.latitude,
      p_pickup_lng:pickup.longitude,
      p_destination_lat:destination.latitude,
      p_destination_lng:destination.longitude,
      p_payment_method:paymentMethod,
      p_price_quote_id:quote.id,
      p_passenger_phone:passengerPhone,
      p_route_stops:Array.isArray(quote.breakdown?.route_stops)?quote.breakdown.route_stops:[],
      p_scheduled_at:body.scheduled_at??null
    });
    if(insertError){
      if(/orders_one_active_per_passenger|duplicate key|unique constraint/i.test(insertError.message??"")){
        const {data:active,error:activeError}=await userClient.from("orders").select("*").eq("passenger_id",who.user.id).in("status",["new","accepted","arrived","in_progress"]).maybeSingle();
        if(activeError)throw activeError;
        if(active)return json({order:active});
      }
      throw insertError;
    }
    return json({order});
  }
  if(action==="route"){
    const routeInput=Array.isArray(body.points)?body.points:[];
    const route=await getRoadRoute(routeInput);
    const routePoints=route.coordinates.map((point:any)=>({latitude:Number(point[1]),longitude:Number(point[0])}));
    return json({route_points:routePoints,distance_km:+(route.distance/1000).toFixed(2),duration_min:Math.round(route.duration/60),route_estimated:false});
  }
  if(!["standard","economy","comfort","comfort_plus"].includes(tariffId))return json({error:"Неизвестный тариф."},400);
  // Prefer a city-specific tariff when supplied; otherwise use the nationwide
  // baseline. This lets every Russian region accept quotes before local tariffs
  // are individually configured, without silently borrowing another city's rates.
  let pricingCity=requestedCity;
  const cityPoints = points;
  let knownCities:any[] = [];
  let originCityId:string|null = null;
  let destinationCityId:string|null = null;
  const toRadCity = (v:number) => v*Math.PI/180;
  const nearestCity = (point:any) => {
    if (!point || !Number.isFinite(Number(point.latitude)) || !Number.isFinite(Number(point.longitude))) return null;
    const nearest = knownCities.map((city:any)=>{
      const dLat=toRadCity(Number(city.latitude)-Number(point.latitude));
      const dLon=toRadCity(Number(city.longitude)-Number(point.longitude));
      const h=Math.sin(dLat/2)**2+Math.cos(toRadCity(Number(point.latitude)))*Math.cos(toRadCity(Number(city.latitude)))*Math.sin(dLon/2)**2;
      return {city,distance:6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h))};
    }).sort((a:any,b:any)=>a.distance-b.distance)[0];
    // Choose the geographically closest city first. If it is outside its
    // service radius, use the national tariff instead of incorrectly assigning
    // a farther city whose radius happens to overlap this point.
    return nearest && nearest.distance<=Number(nearest.city.radius_km) ? nearest.city : null;
  };
  if (cityPoints.length) {
    const { data: cities, error: cityError } = await db.from("service_cities")
      .select("city_id,latitude,longitude,radius_km").eq("is_active", true);
    if (cityError) throw cityError;
    knownCities=cities||[];
    originCityId=nearestCity(cityPoints[0])?.city_id ?? null;
    destinationCityId=nearestCity(cityPoints[cityPoints.length-1])?.city_id ?? null;
    if (originCityId) pricingCity=originCityId;
  }
  let {data:t,error:te}=await db.from("city_tariff_configs").select("*").eq("city_id",pricingCity).eq("tariff_id",pricingTariffId).eq("active",true).maybeSingle();
  if(te)throw te;
  if(!t && pricingCity!=="russia_default"){
    pricingCity="russia_default";
    const fallback=await db.from("city_tariff_configs").select("*").eq("city_id",pricingCity).eq("tariff_id",pricingTariffId).eq("active",true).maybeSingle();
    if(fallback.error)throw fallback.error;
    t=fallback.data;
  }
  if(!t)return json({error:"Тариф пока не настроен для этого региона."},404);
  const isNationalDefault=pricingCity==="russia_default";
  if(points.length<2||!points.every((p:any)=>Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude))))return json({error:"Сначала построй маршрут на карте."},400);
  const route=await getRoadRoute(points);
  const routeKm=route.distance/1000,routeMin=route.duration/60,start=points[0],end=points[points.length-1];
  // Avoid city-specific coordinate polygons. Until a proper city-boundary dataset
  // is configured, apply the intercity rate band to long routes (>35 km).
  const outside=routeKm>35;
  const perKm=outside?n(t.out_per_km_rub):n(t.city_per_km_rub),perMin=outside?n(t.out_per_min_rub):n(t.city_per_min_rub);
  const billableKm=Math.max(0,routeKm-n(t.included_km)),billableMin=Math.max(0,routeMin-n(t.included_min));
  // min_price_rub is a minimum fare floor, not an extra charge stacked on top of the base fare.
  let routeCost=billableKm*perKm+billableMin*perMin;
  // 90 RUB is the minimum/base fare for the Women's tariff; city-specific per-km and per-minute rates are added above it.
  const baseFareRub=90;
  let fixedRoutePrice:number|null = null;
  if (originCityId && destinationCityId && originCityId!==destinationCityId && routeKm>35) {
    const { data: fixedRoute, error: fixedRouteError } = await db.from("intercity_route_prices")
      .select("fixed_price_rub").eq("from_city_id",originCityId).eq("to_city_id",destinationCityId)
      .eq("tariff_id",pricingTariffId).eq("is_active",true).maybeSingle();
    if (fixedRouteError) throw fixedRouteError;
    if (fixedRoute?.fixed_price_rub != null) {
      fixedRoutePrice=n(fixedRoute.fixed_price_rub);
      routeCost=Math.max(0,fixedRoutePrice-baseFareRub);
    }
  }
  const pickupKm=0,pickupMin=0,pickupCost=0;
  // Order extras are intentionally disabled; only the selected tariff changes the fare.
  const opts:string[]=[];
  const optionsCost=0;

  // Moscow time is used consistently for KМВ tariff windows.
  const localParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Moscow", hour: "2-digit", hourCycle: "h23", weekday: "short"
  }).formatToParts(new Date());
  const localHour = Number(localParts.find(x=>x.type==="hour")?.value ?? 12);
  const localWeekday = localParts.find(x=>x.type==="weekday")?.value ?? "Mon";
  const nightMultiplier = localHour >= 22 || localHour < 6 ? n(t.night_multiplier) || 1 : 1;
  const peakMultiplier = (localHour >= 7 && localHour < 10) || (localHour >= 17 && localHour < 20) ? n(t.peak_multiplier) || 1 : 1;
  const weekendMultiplier = localWeekday === "Sat" || localWeekday === "Sun" ? n(t.weekend_multiplier) || 1 : 1;

  // Count fresh online drivers within 10 km of pickup. Frozen or occupied
  // drivers are excluded so the scarcity coefficient reflects dispatch capacity.
  const [presenceResult, locationsResult, frozenResult, activeOrdersResult] = await Promise.all([
    db.from("driver_presence").select("driver_id").eq("is_online", true).gte("updated_at", new Date(Date.now()-90000).toISOString()),
    db.from("driver_locations").select("driver_id,latitude,longitude,updated_at").gte("updated_at", new Date(Date.now()-90000).toISOString()),
    db.from("driver_freezes").select("driver_id").is("lifted_at", null).gt("expires_at", new Date().toISOString()),
    db.from("orders").select("driver_id").in("status", ["accepted","arrived","in_progress"]).not("driver_id","is",null)
  ]);
  if (presenceResult.error) throw presenceResult.error;
  if (locationsResult.error) throw locationsResult.error;
  if (frozenResult.error) throw frozenResult.error;
  if (activeOrdersResult.error) throw activeOrdersResult.error;
  const toRad = (v:number) => v*Math.PI/180;
  const distanceKm = (a:any,b:any) => {
    const dLat=toRad(Number(b.latitude)-Number(a.latitude)),dLon=toRad(Number(b.longitude)-Number(a.longitude));
    const h=Math.sin(dLat/2)**2+Math.cos(toRad(Number(a.latitude)))*Math.cos(toRad(Number(b.latitude)))*Math.sin(dLon/2)**2;
    return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
  };
  const onlineIds = new Set((presenceResult.data||[]).map((x:any)=>x.driver_id));
  const frozenIds = new Set((frozenResult.data||[]).map((x:any)=>x.driver_id));
  const busyIds = new Set((activeOrdersResult.data||[]).map((x:any)=>x.driver_id));
  const availableDrivers = (locationsResult.data||[]).filter((x:any)=>
    onlineIds.has(x.driver_id) && !frozenIds.has(x.driver_id) && !busyIds.has(x.driver_id)
    && distanceKm(start,x)<=10
  ).length;
  const surgeThreshold = Math.max(0, Math.floor(n(t.surge_driver_threshold)));
  const surge = surgeThreshold > 0 && availableDrivers < surgeThreshold ? Math.max(1,n(t.surge_multiplier)) : 1;
  const surgeReason = surge > 1 ? `Мало свободных водителей рядом: ${availableDrivers}` : "Достаточно свободных водителей";
  const tariffMultiplier = tariffId === "comfort" ? 1.20 : tariffId === "comfort_plus" ? 1.25 : 1;
  const tariffSurcharge = 0;
  const timeMultiplier = nightMultiplier * peakMultiplier * weekendMultiplier;
  const demandMultiplier = surge;
  // Charge each started minute after the configured free waiting period.
  const waitCost=0;
  const tolls=0,discount=0;
  const subtotal=baseFareRub+routeCost+optionsCost+tariffSurcharge+tolls-discount;
  const femaleFare=Math.max(n(t.min_price_rub),subtotal*timeMultiplier*demandMultiplier);
  // The old fare contained a 1.5 multiplier. Applying 70% of that total
  // reduces every route by exactly 30% while preserving child/delivery premiums.
  const allTariffsMultiplier=1.05;
  const minimumFareRub=190;
  const fareBeforeWaiting=Math.max(Math.round(minimumFareRub*tariffMultiplier),Math.round(femaleFare*tariffMultiplier*allTariffsMultiplier));
  // Waiting is an exact flat add-on: it is not multiplied by tariff, demand or time factors.
  const total=fareBeforeWaiting+waitCost;
  const rawRoutePoints=Array.isArray(route.coordinates)?route.coordinates:[];
  const routeStride=Math.max(1,Math.ceil(rawRoutePoints.length/250));
  const routePoints=rawRoutePoints
    .filter((point:any,index:number)=>Array.isArray(point)&&point.length>=2&&Number.isFinite(Number(point[0]))&&Number.isFinite(Number(point[1]))&&(index===0||index===rawRoutePoints.length-1||index%routeStride===0))
    .map((point:any)=>({latitude:Number(point[1]),longitude:Number(point[0])}))
    .filter((point:any)=>Math.abs(point.latitude)<=90&&Math.abs(point.longitude)<=180);
  const safeRoutePoints=routePoints.length>=2?routePoints:[{latitude:n(start.latitude),longitude:n(start.longitude)},{latitude:n(end.latitude),longitude:n(end.longitude)}];
  const routeStops=Array.isArray(body.route_stops)?body.route_stops.slice(0,4).map((stop:any)=>({latitude:n(stop.latitude),longitude:n(stop.longitude),address:String(stop.address||"").trim().slice(0,240)})).filter((stop:any)=>Number.isFinite(stop.latitude)&&Math.abs(stop.latitude)<=90&&Number.isFinite(stop.longitude)&&Math.abs(stop.longitude)<=180&&stop.address.length>=2):[];
  if(Array.isArray(body.route_stops)&&routeStops.length!==body.route_stops.length)return json({error:"Проверь адреса промежуточных остановок."},400);
  if(routeStops.length!==Math.max(0,points.length-2)||routeStops.some((stop:any,index:number)=>Math.abs(stop.latitude-Number(points[index+1]?.latitude))>0.00001||Math.abs(stop.longitude-Number(points[index+1]?.longitude))>0.00001))return json({error:"Промежуточные остановки не совпадают с рассчитанным маршрутом."},400);
  const breakdown={route_stops:routeStops,tariff:tariffId==="comfort"?"Детский":tariffId==="comfort_plus"?"Доставка":t.name,route_provider:"OSRM / OpenStreetMap",city_id:pricingCity,pricing_scope:isNationalDefault?"russia_national_default":"city_specific",route_km:+routeKm.toFixed(2),route_min:Math.round(routeMin),route_estimated:route.estimated===true,route_points:safeRoutePoints,included_km:n(t.included_km),included_min:n(t.included_min),billable_km:+billableKm.toFixed(2),billable_min:+billableMin.toFixed(2),min_price:n(t.min_price_rub),base_fare:baseFareRub,route_cost:+routeCost.toFixed(2),fixed_route_price:fixedRoutePrice,from_city_id:originCityId,to_city_id:destinationCityId,pickup_km:+pickupKm.toFixed(2),pickup_min:Math.round(pickupMin),pickup_cost:+pickupCost.toFixed(2),available_drivers_nearby:availableDrivers,surge_multiplier:surge,surge_reason:surgeReason,night_multiplier:nightMultiplier,peak_multiplier:peakMultiplier,weekend_multiplier:weekendMultiplier,time_multiplier:+timeMultiplier.toFixed(3),tariff_multiplier:tariffMultiplier,all_tariffs_multiplier:allTariffsMultiplier,minimum_fare_rub:minimumFareRub,tariff_surcharge:+tariffSurcharge.toFixed(2),tariff_surcharge_reason:tariffId==="comfort"?"+20% к Женскому":tariffId==="comfort_plus"?"+25% к Женскому":"Базовый тариф",options:opts,options_cost:optionsCost,tolls,discount,free_wait_min:n(t.free_wait_min),wait_minutes:0,wait_cost:waitCost,subtotal:+subtotal.toFixed(2),total,currency:"RUB"};
  const {data:q,error:qe}=await db.from("price_quotes").insert({passenger_id:who.user.id,city_id:pricingCity,tariff_id:tariffId,route_km:routeKm,route_min:routeMin,amount_rub:total,pickup_lat:n(start.latitude),pickup_lng:n(start.longitude),destination_lat:n(end.latitude),destination_lng:n(end.longitude),breakdown,expires_at:new Date(Date.now()+240000).toISOString()}).select("id,amount_rub,expires_at,breakdown").single();
  if(qe)throw qe;
  return json({price_token:q.id,amount_rub:q.amount_rub,expires_at:q.expires_at,breakdown,route_estimated:route.estimated===true,route_points:safeRoutePoints});
 }catch(e){const message=e instanceof Error?e.message:"Ошибка расчёта цены.";const status=typeof (e as any)?.status==="number"?(e as any).status:400;console.error("pricing-service",message);return json({error:message},status);}
});
