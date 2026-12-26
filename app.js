import config from "./config.js";
// فتح المتصفح الخارجي لو الموقع مفتوح من فيسبوك أو ماسنجر
const ua=navigator.userAgent;
if(/FBAN|FBAV|FB_IAB|Messenger|Instagram/i.test(ua)){
  const bare=location.host+location.pathname, android=/Android/i.test(ua);
  const url=android
    ? "intent://"+bare+"#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url="+encodeURIComponent(location.href)+";end"
    : "x-safari-https://"+bare;
  const box=document.createElement("div");box.className="card";
  const p=document.createElement("p");
  p.textContent="عشان تدخل بجوجل افتح الموقع في المتصفح. لو الزرار ماشتغلش، دوس على ⋯ واختار الفتح في المتصفح. أو سجّل هنا بالإيميل.";
  const go=document.createElement("button");go.textContent=android?"افتح في Chrome":"افتح في Safari";
  go.onclick=()=>{location.href=url};
  box.append(p,go);document.querySelector("main").prepend(box);
  document.getElementById("google").hidden=true;
  // التحويل التلقائي: أندرويد بس ومرة واحدة
  let tried=false;
  try{tried=sessionStorage.getItem("ext");sessionStorage.setItem("ext","1")}catch(e){}
  if(android&&!tried)location.href=url;
}
const V="https://www.gstatic.com/firebasejs/10.12.2/";
const {initializeApp}=await import(V+"firebase-app.js");
const A=await import(V+"firebase-auth.js");
const F=await import(V+"firebase-firestore.js");
const app=initializeApp(config), auth=A.getAuth(app), db=F.getFirestore(app);
const $=id=>document.getElementById(id);
let user=null, queue=[], current=null;
const req=id=>F.doc(db,"requests",id);
const sub=(name,id)=>F.doc(db,"users",user.uid,name,id);
const col=name=>F.collection(db,"users",user.uid,name);
const fail=(el,e)=>{console.error(e);$(el).textContent="حصلت مشكلة، جرّب تاني."};

function show(v){
  ["pray","mine"].forEach(x=>$(x).hidden=x!==v);
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("ghost",b.dataset.v!==v));
  if(v==="mine")drawMine().catch(e=>fail("msg",e));
}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>show(b.dataset.v));

function next(){
  current=queue.pop();
  $("dua").value="";$("dua").hidden=!current;
  $("req").textContent=current?current.data().text:"مفيش طلبات جديدة دلوقتي.";
  ["done","skip","report"].forEach(i=>$(i).hidden=!current);
}
async function loadQueue(){
  const [all,mine,prayed]=await Promise.all([
    F.getDocs(F.query(F.collection(db,"requests"),F.where("status","==","approved"),F.where("done","==",false),F.limit(100))),
    F.getDocs(col("mine")),F.getDocs(col("prayed"))]);
  const skip=new Set([...mine.docs,...prayed.docs].map(d=>d.id));
  queue=all.docs.filter(d=>!skip.has(d.id)).sort(()=>Math.random()-.5);
  next();
}
$("done").onclick=async()=>{
  const c=current;if(!c)return;
  const text=$("dua").value.replace(/\s+/g," ").trim();
  if(/[0-9٠-٩]{7,}|http|www\.|@|\.com/i.test(text.replace(/[\s-]/g,""))){$("note").textContent="امسح الأرقام واللينكات من الدعاء.";return}
  $("done").disabled=true;
  try{
    const b=F.writeBatch(db);
    const mark={at:F.serverTimestamp()};
    if(text){
      const d=F.doc(F.collection(db,"requests",c.id,"duas"));
      mark.dua=d.id;b.set(d,{text,createdAt:F.serverTimestamp()});
    }
    b.set(sub("prayed",c.id),mark);
    b.update(req(c.id),{count:F.increment(1)});
    await b.commit();$("note").textContent="ولك بمثل.";next();
  }catch(e){fail("note",e)}
  $("done").disabled=false;
};
$("skip").onclick=next;
$("report").onclick=async()=>{
  try{await F.setDoc(F.doc(db,"reports",current.id+"_"+user.uid),{request:current.id});$("note").textContent="وصل البلاغ.";next()}
  catch(e){fail("note",e)}
};

async function fetchAll(name){
  const ids=(await F.getDocs(col(name))).docs.map(d=>d.id);
  const res=await Promise.allSettled(ids.map(i=>F.getDoc(req(i))));
  return res.filter(r=>r.status==="fulfilled"&&r.value.exists()).map(r=>r.value);
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
async function drawMine(){
  const [mine,prayed]=await Promise.all([fetchAll("mine"),fetchAll("prayed")]);
  const box=$("list");box.textContent="";
  if(!mine.length)box.append(el("p","لسه مبعتش طلبات.","card"));
  const duas=await Promise.all(mine.map(d=>F.getDocs(F.collection(db,"requests",d.id,"duas"))));
  mine.forEach((d,i)=>{
    const r=d.data(),c=el("div","","card");
    const state=r.done?"الحمد لله، اتقضت.":r.status!=="approved"?"طلبك تحت المراجعة.":"أشخاص دعولك: "+r.count;
    c.append(el("p",r.text),el("p",state,"mute"));
    if(!r.done&&r.status==="approved"){
      const b=el("button","اتقضت");
      b.onclick=()=>F.updateDoc(req(d.id),{done:true}).then(drawMine).catch(e=>fail("msg",e));
      c.append(b);
    }
    duas[i].docs.forEach(x=>{
      const t=x.data().text,q=el("div","","card"),h=el("button","إبلاغ وحذف","ghost");
      h.onclick=async()=>{
        try{await F.setDoc(F.doc(db,"reports",d.id+"_"+user.uid),{request:d.id,text:t})}catch(e){console.error(e)}
        F.deleteDoc(x.ref).then(drawMine).catch(e=>fail("msg",e));
      };
      q.append(el("p",t),h);c.append(q);
    });
    box.append(c);
  });
  prayed.filter(d=>d.data().done).forEach(d=>box.append(el("p","بشرى: طلب دعيت له اتقضى ✅ «"+d.data().text+"»","card")));
}

$("send").onclick=async()=>{
  const text=$("text").value.trim();
  if(!user){$("login").hidden=false;$("lmsg").textContent="ادخل الأول وبعدين ابعت.";$("login").scrollIntoView();return}
  if(!text){$("msg").textContent="اكتب طلبك الأول.";return}
  if(/[0-9٠-٩]{7,}|http|www\.|@|\.com/i.test(text.replace(/[\s-]/g,""))){$("msg").textContent="امسح الأرقام واللينكات من الطلب.";return}
  $("send").disabled=true;
  try{
    const r=F.doc(F.collection(db,"requests")),b=F.writeBatch(db);
    b.set(r,{text,status:"approved",count:0,done:false,createdAt:F.serverTimestamp()});
    b.set(sub("mine",r.id),{at:F.serverTimestamp()});
    await b.commit();$("text").value="";$("msg").textContent="وصل طلبك، وبقى ظاهر للناس.";$("app").hidden=false;show("mine");
  }catch(e){fail("msg",e)}
  $("send").disabled=false;
};

const mail=fn=>()=>fn(auth,$("email").value,$("pass").value).catch(()=>$("lmsg").textContent="راجع الإيميل وكلمة السر.");
$("signin").onclick=mail(A.signInWithEmailAndPassword);
$("signup").onclick=mail(A.createUserWithEmailAndPassword);
$("google").onclick=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider()).catch(e=>{console.error(e);$("lmsg").textContent="الدخول ماكملش. كود الخطأ: "+(e.code||e.message)});
$("enter").onclick=()=>{if(user)A.signOut(auth);else{$("login").hidden=false;$("login").scrollIntoView()}};
$("out").onclick=async()=>{
  if(!confirm("متأكد إنك عايز تمسح حسابك وطلباتك؟"))return;
  try{
    for(const d of (await F.getDocs(col("mine"))).docs){
      for(const x of (await F.getDocs(F.collection(db,"requests",d.id,"duas"))).docs)await F.deleteDoc(x.ref);
      const b=F.writeBatch(db);
      if((await F.getDoc(req(d.id))).exists())b.delete(req(d.id));
      b.delete(d.ref);await b.commit();
    }
    await A.deleteUser(user);
  }catch(e){alert("اخرج وادخل تاني وبعدين امسح الحساب.")}
};
// ضع هنا معرّف قناتك (يبدأ بـ UC)
const CHANNEL_ID="UCQdOgWJh1zJ6MInTDcw0Stg";
function popup(u){
  if(CHANNEL_ID==="PUT_HERE"||!u.providerData.some(p=>p.providerId==="google.com"))return;
  try{if(localStorage.getItem("subs"))return;localStorage.setItem("subs","1")}catch(e){}
  const d=document.createElement("div");
  d.className="g-ytsubscribe";d.dataset.channelid=CHANNEL_ID;d.dataset.layout="default";d.dataset.count="hidden";
  $("yt").replaceChildren(d);$("subs").showModal();
  if(window.gapi?.ytsubscribe)window.gapi.ytsubscribe.go($("yt"));
  else{const s=document.createElement("script");s.src="https://apis.google.com/js/platform.js";document.head.append(s)}
}
$("close").onclick=()=>$("subs").close();
A.onAuthStateChanged(auth,u=>{
  if(u)popup(u);
  user=u;$("enter").textContent=u?"خروج":"دخول";$("login").hidden=true;$("app").hidden=!u;
  if(u){show("pray");loadQueue().catch(e=>fail("note",e))}
});
