const $=id=>document.getElementById(id);
const hijriParts=new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura",{month:"numeric",day:"numeric"});
const part=(d,t)=>+hijriParts.formatToParts(d).find(p=>p.type===t).value;
const fmt=(cal,o)=>new Intl.DateTimeFormat("ar-EG-u-ca-"+cal,o);
const today=new Date();today.setHours(12,0,0,0);
const long={weekday:"long",day:"numeric",month:"long",year:"numeric"};

$("greg").textContent=fmt("gregory",long).format(today);
$("hij").textContent=fmt("islamic-umalqura",long).format(today);

// العد التنازلي لرمضان
if(part(today,"month")===9){
  $("days").textContent=part(today,"day").toLocaleString("ar-EG");
  $("dlabel").textContent="رمضان كريم، النهارده يوم في الشهر المبارك";
}else{
  const d=new Date(today);let n=0;
  while(part(d,"month")!==9&&n<400){d.setDate(d.getDate()+1);n++}
  $("days").textContent=n.toLocaleString("ar-EG");
  $("dlabel").textContent="يوم فاضل على رمضان المبارك (تقريباً، حسب رؤية الهلال)";
}

// التقويم
let view=new Date(today.getFullYear(),today.getMonth(),1,12);
function calendar(){
  $("mname").textContent=fmt("gregory",{month:"long",year:"numeric"}).format(view);
  const g=$("grid");g.textContent="";
  ["ح","ن","ث","ر","خ","ج","س"].forEach(x=>{const b=document.createElement("b");b.textContent=x;g.append(b)});
  for(let i=0;i<view.getDay();i++)g.append(document.createElement("span"));
  const d=new Date(view);
  while(d.getMonth()===view.getMonth()){
    const c=document.createElement("div"),s=document.createElement("small");
    c.textContent=d.getDate().toLocaleString("ar-EG");
    s.textContent=part(d,"day").toLocaleString("ar-EG");
    if(d.toDateString()===today.toDateString())c.className="today";
    c.title=fmt("islamic-umalqura",long).format(d);
    c.append(s);g.append(c);d.setDate(d.getDate()+1);
  }
}
$("prev").onclick=()=>{view.setMonth(view.getMonth()-1);calendar()};
$("nextm").onclick=()=>{view.setMonth(view.getMonth()+1);calendar()};
calendar();

// مواقيت الصلاة
const names={Fajr:"الفجر",Sunrise:"الشروق",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"};
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"Africa/Cairo";
const city=zone.split("/").pop().replace(/_/g," ");
const two=n=>String(n).padStart(2,"0");
let latest=0;
async function times(query,place){
  const id=++latest, now=new Date();
  const date=two(now.getDate())+"-"+two(now.getMonth()+1)+"-"+now.getFullYear();
  const path=query.lat!==undefined
    ? "timings/"+date+"?latitude="+query.lat+"&longitude="+query.lng
    : "timingsByAddress/"+date+"?address="+encodeURIComponent(query.address);
  try{
    const res=await fetch("https://api.aladhan.com/v1/"+path);
    if(!res.ok)throw new Error(res.status);
    const t=(await res.json()).data.timings;
    if(id!==latest)return;
    const box=$("times");box.textContent="";
    for(const [k,label] of Object.entries(names)){
      let [h,m]=t[k].split(":").map(Number);
      const c=document.createElement("div"),b=document.createElement("b");
      b.textContent=(h%12||12)+":"+two(m)+(h<12?" ص":" م");
      c.append(label,b);box.append(c);
    }
    $("place").textContent=place;
  }catch(e){if(id===latest)$("place").textContent="تعذر تحميل المواقيت، حدّث الصفحة."}
}
times({address:city},"المواقيت حسب مدينة: "+city);
function locate(){
  navigator.geolocation?.getCurrentPosition(
    p=>times({lat:p.coords.latitude.toFixed(2),lng:p.coords.longitude.toFixed(2)},"المواقيت حسب موقعك الحالي"),
    ()=>{$("loc").textContent="اسمح بالوصول للموقع وحاول تاني"});
}
$("loc").onclick=locate;
locate();
