const $ = (id) => document.getElementById(id);
const screens = ["authScreen","locationScreen","appScreen","counterScreen","cartScreen","paymentScreen","receiptScreen","infoScreen"];
let currentCity = "Hyderabad", currentBranch = "IT SEZ", currentCounter = null, currentUserEmail = "", currentUserId = null;
let cart = {}, otpCode = "", otpExpiry = 0, otpInterval = null, lastReceipt = null;
const counters = [
  {id:"anand",name:"Anand pure veg",location:"T2-GF",rating:"4.2",emoji:"🥗",logo:"Anand pure veg.png",color:"veg",categories:{"Meals":[["Veg Meals",149],["Sambar rice",60],["Curd",50],["Veg Biryani",80]],"Tiffins":[["Dosa",40],["Onion Dosa",50],["Podi Dosa",45],["Ghee Dosa",50],["Masala Dosa",60],["Utappam",60],["Pongal",40],["Vada (2)",40],["Idli (2)",40],["Poori (3)",50]]}},
  {id:"biryani",name:"Hyderabad dum biryani",location:"T1-1F",rating:"4.0",emoji:"🍛",logo:"Hyderabad Dum Biryani.png",categories:{"Biryani & meals":[["Chicken dum biryani",149],["Mutton dum biryani",179],["Non-veg thali (sweet, chicken dum biryani, chicken 65 (4 pcs), 1 roti, dal curry & raita)",249]],"Starters":[["Chilli chicken",100],["Chicken pakoda",100]],"Beverages & desserts":[["Coco cola",50],["Apricot delight",100]]}},
  {id:"ashok",name:"Ashok caterings",location:"T2-1F",rating:"4.4",emoji:"🍽️",logo:"Ashok Catering_ Fresh Food, Better Workdays.png",categories:{"Tiffins":[["Dosa",40],["Onion Dosa",50],["Podi Dosa",45],["Ghee Dosa",50],["Masala Dosa",60],["Utappam",60],["Pongal",40],["Vada (2)",40],["Idli (2)",40],["Poori (3)",50]],"Hot Beverages":[["Tea",15],["Coffee",15]]}},
  {id:"holiday",name:"Holliday Ice cream and Juices",location:"T1-GF",rating:"4.3",emoji:"🍨",logo:"Holliday.png",categories:{"Ice Creams & desserts":[["Vanilla",40],["Butter scotch",50],["Blackcurrent",50],["Pista ice cream",50],["Straw berry",40],["America Delight",60],["Dry Fruit",70],["Brownie 50g",60],["Banana cake",40]],"Juices":[["Apple juice",60],["Banana juice",40],["Pineapple juice",50],["Butter milk",20],["Grape juice",50],["Pomegranate juice",60],["Mosambi juice",50],["Badam milk",30]]}},
  {id:"mrtea",name:"Mr.Tea",location:"T3-GF",rating:"4.3",emoji:"🧋",logo:"Mr. Tea.png",categories:{"Hot Beverages":[["Tea",15],["Coffee",15],["Milk",15],["Black coffee",20],["Ginger tea",20],["Elachi tea",20],["Lemon tea",20],["Badam tea",20],["Cardamom tea",20],["Biscuits any 1",5]],"Snacks":[["Samosa (2)",30],["Bonda (2)",30],["Bajji (2)",30],["Masala vada",15]]}},
  {id:"ruth",name:"Ruth's cafe, cool drinks and hot beverages",location:"T1-2F",rating:"4.3",emoji:"☕",logo:"Ruth's cafe.png",categories:{"Hot Beverages":[["Tea",15],["Coffee",15],["Black coffee",20],["Ginger tea",20],["Elachi tea",20],["Lemon tea",20],["Samosa (2)",30]],"Juices":[["Apple juice",60],["Banana juice",40],["Pineapple juice",50],["Butter milk",20],["Grape juice",50],["Pomegranate juice",60],["Mosambi juice",50],["Badam milk",30]]}}
];
const recommendations = [
  {counter:"biryani",item:"Chicken dum biryani",price:149,emoji:"🍛",label:"LUNCH FAVOURITE"},
  {counter:"ruth",item:"Tea",price:15,emoji:"☕",label:"QUICK BREAK"},
  {counter:"holiday",item:"Brownie 50g",price:60,emoji:"🍰",label:"SWEET TREAT"}
];
function showScreen(id){screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));window.scrollTo(0,0)}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2500)}
function enterApp(){showScreen("locationScreen")}
async function postJson(url, body){
 const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await response.json();
 if(!response.ok)throw new Error(data.error||"The request could not be completed.");
 return data;
}
function openHome(){showScreen("appScreen");renderHome()}
function renderHome(){
  $("currentLocation").textContent=`${currentCity} · ${currentBranch}`;$("footerLocation").textContent=`${currentCity} · ${currentBranch}`;
  $("recommendationRow").innerHTML=recommendations.map(r=>{const c=counters.find(x=>x.id===r.counter);return `<article class="recommend-card" data-open="${c.id}"><img class="food-thumb counter-logo-thumb" src="/logos/${encodeURIComponent(c.logo)}" alt="${c.name} logo"><div><p>${r.label}</p><h3>${r.item}</h3><p>${c.name} · ₹${r.price}</p></div></article>`}).join("");
  $("counterGrid").innerHTML=counters.map(c=>`<article class="counter-card" data-open="${c.id}"><div class="counter-image"><img src="/logos/${encodeURIComponent(c.logo)}" alt="${c.name} logo"><span class="open-label">View menu →</span></div><div class="counter-details"><h3>${c.name}</h3><p>${c.location}</p><div class="counter-foot"><span class="counter-loc">Food counter</span><span class="counter-rating">★ ${c.rating}</span></div></div></article>`).join("");
  updateCartCounts();
}
function openCounter(id){currentCounter=counters.find(c=>c.id===id);if(!currentCounter)return;$("counterTitle").textContent=currentCounter.name;$("counterMeta").textContent=`${currentCounter.location} · ★ ${currentCounter.rating}`;$("counterLogo").src=`/logos/${encodeURIComponent(currentCounter.logo)}`;$("counterLogo").alt=`${currentCounter.name} logo`;renderMenu();showScreen("counterScreen")}
function itemKey(counter,item){return `${counter.id}::${item[0]}`}
function renderMenu(){
  $("menuItems").innerHTML=Object.entries(currentCounter.categories).map(([cat,items])=>`<h3 class="menu-category">${cat}</h3>${items.map(item=>{const key=itemKey(currentCounter,item),q=cart[key]?.qty||0;return `<article class="menu-item"><div><h3>${item[0]}</h3><small>${currentCounter.name}</small></div><div class="menu-price">₹${item[1]}</div><div>${q?qtyHtml(key,q):`<button class="add-btn" data-add="${encodeURIComponent(key)}">+ ADD</button>`}</div></article>`}).join("")}`).join("");
}
function qtyHtml(key,q){return `<div class="qty-control"><button data-change="${encodeURIComponent(key)}" data-delta="-1">−</button><b>${q}</b><button data-change="${encodeURIComponent(key)}" data-delta="1">+</button></div>`}
function addItem(key){const [cid,name]=key.split("::"),c=counters.find(x=>x.id===cid);let found;for(const arr of Object.values(c.categories)){found=arr.find(x=>x[0]===name);if(found)break}if(!found)return;if(!cart[key])cart[key]={counter:c.name,name,price:found[1],qty:0};cart[key].qty++;updateCartCounts();if(currentCounter)renderMenu()}
function changeQty(key,delta){if(!cart[key])return;cart[key].qty+=delta;if(cart[key].qty<=0)delete cart[key];updateCartCounts();if(!$("counterScreen").classList.contains("hidden"))renderMenu();if(!$("cartScreen").classList.contains("hidden"))renderCart()}
function updateCartCounts(){const n=Object.values(cart).reduce((s,x)=>s+x.qty,0);$("navCartCount").textContent=n;$("counterCartCount").textContent=n;$("counterCartItems").textContent=`${n} item${n===1?"":"s"} selected`;$("counterCartTotal").textContent=`₹${cartTotal()}`;$("counterCartBar").classList.toggle("hidden",n===0)}
function cartTotal(){return Object.values(cart).reduce((s,x)=>s+x.qty*x.price,0)}
function renderCart(){
 const entries=Object.entries(cart);$("cartItems").innerHTML=entries.length?entries.map(([key,x])=>`<article class="cart-row"><div><h3>${x.name}</h3><p>${x.counter} · ₹${x.price} each</p></div><div class="qty-control"><button data-change="${encodeURIComponent(key)}" data-delta="-1">−</button><b>${x.qty}</b><button data-change="${encodeURIComponent(key)}" data-delta="1">+</button></div><b>₹${x.qty*x.price}</b></article>`).join(""):`<div class="info-card">Your cart is empty. Explore the counters and add your favourites.</div>`;
 $("itemsTotal").textContent=`₹${cartTotal()}`;$("grandTotal").textContent=`₹${cartTotal()}`;$("checkoutBtn").disabled=!entries.length;$("checkoutBtn").style.opacity=entries.length?1:.5;updateCartCounts();
}
function openCart(){renderCart();showScreen("cartScreen")}
function showInfo(type){$("infoTitle").textContent=type==="history"?"Order history":type==="help"?"Help & support":"Payments";let content;if(type==="history")content=lastReceipt?`<b>Most recent order</b><p>Bill ${lastReceipt.bill} · ${lastReceipt.date}</p><p>${lastReceipt.mode} · ₹${lastReceipt.total}</p>`:"No orders yet. Your completed orders will appear here.";else if(type==="help")content="<b>Need help?</b><p>This is a demo cafeteria app. For order issues, contact your office food-court administrator.</p><p>Demo support: help@deskdine.example</p>";else content="<b>Available demo payment modes</b><p>UPI · Card · Cash</p><p>No real payment details are collected or processed in this demo.</p>";$("infoContent").innerHTML=content;showScreen("infoScreen")}
async function sendReceiptEmail(){
 const email=$("receiptEmail").value.trim();
 if(!email||!lastReceipt)return toast("Enter an email address for your receipt.");
 $("emailStatus").textContent=`Sending receipt to ${email}...`;
 $("emailReceipt").classList.add("hidden");
 try{
  await postJson("/api/receipts/email",{email,receipt:lastReceipt});
  $("emailStatus").textContent=`Receipt sent to ${email}.`;
 }catch(error){
  $("emailStatus").textContent=`Could not send receipt: ${error.message}`;
  $("emailReceipt").classList.remove("hidden");
 }
}
async function placeOrder(){
 if(!Object.keys(cart).length)return;
 if(!$("receiptEmail").checkValidity())return $("receiptEmail").reportValidity();
 const mode=document.querySelector('input[name="paymentMode"]:checked').value;
 const bill="DD"+Date.now().toString().slice(-8);
 lastReceipt={bill,total:cartTotal(),mode,date:new Date().toLocaleString(),items:Object.values(cart).map(x=>({...x}))};
 try{
  await postJson("/api/orders",{userId:currentUserId,email:$("receiptEmail").value.trim(),receipt:lastReceipt});
 }catch(error){
  toast(`Could not save order: ${error.message}`);
  return;
 }
 $("billNumber").textContent=bill;$("receiptTotal").textContent=`₹${lastReceipt.total}`;$("receiptMode").textContent=mode;
 $("receiptItems").innerHTML=lastReceipt.items.map(x=>`<div class="receipt-line"><span>${x.name} × ${x.qty}</span><b>₹${x.qty*x.price}</b></div>`).join("");
 $("cashMessage").textContent=mode==="Cash"?"Please show this demo bill at the counter and pay in cash.":"Demo payment successful. No money has been charged.";
 cart={};updateCartCounts();showScreen("receiptScreen");await sendReceiptEmail();
}
function goToLogin(){showScreen("authScreen");$("loginPanel").classList.remove("hidden");$("forgotPanel").classList.add("hidden");$("createPanel").classList.add("hidden")}
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{
  const data=await postJson("/api/auth/login",{identifier:$("username").value,password:$("password").value});
  currentUserEmail=data.user.email;
  currentUserId=data.user.id;
  $("receiptEmail").value=currentUserEmail;
  $("receiptEmail").readOnly=true;
  $("password").value="";
  toast("Login successful!");
  enterApp();
 }catch(error){toast(error.message)}
});
$("guestBtn").onclick=()=>{currentUserEmail="";currentUserId=null;$("receiptEmail").value="";$("receiptEmail").readOnly=false;toast("Continuing as guest");enterApp()};
$("forgotPassword").onclick=()=>{$("loginPanel").classList.add("hidden");$("forgotPanel").classList.remove("hidden")};
$("createAccount").onclick=()=>{$("loginPanel").classList.add("hidden");$("createPanel").classList.remove("hidden")};
$("backLogin").onclick=goToLogin;$("backLogin2").onclick=goToLogin;
document.querySelectorAll("[data-toggle]").forEach(b=>b.addEventListener("click",()=>{const el=$(b.dataset.toggle);if(!el)return; if(el.id==="demoOtpValue"){const visible=el.dataset.visible==="true";el.textContent=visible?"••••••":otpCode;el.dataset.visible=String(!visible)}else el.type=el.type==="password"?"text":"password"}));
$("newPhone").addEventListener("input",()=>{$("newPhone").value=$("newPhone").value.replace(/\D/g,"").slice(0,10)});
$("createAccountForm").addEventListener("submit",e=>{
  e.preventDefault();
  const password=$("newPass").value;
  const confirmation=$("confirmPass").value;
  if(password.length<8||password.length>128||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password)||!/[^A-Za-z0-9]/.test(password))return toast("Password must be 8-128 characters and include a letter, a number, and a special character.");
  if(password!==confirmation)return toast("Passwords do not match.");
  postJson("/api/auth/register",{
   firstName:$("newFirstName").value,
   lastName:$("newLastName").value,
   phone:$("newPhone").value,
   email:$("newEmail").value,
   password
  }).then(data=>{
   $("username").value=$("newEmail").value.trim();
   $("newPass").value="";
   $("confirmPass").value="";
   $("password").value="";
   goToLogin();
   toast(data.message);
  }).catch(error=>toast(error.message));
});
$("generateOtp").onclick=async()=>{const destination=$("otpDestination").value.trim();if(!destination)return toast("Enter an email or phone number.");try{const res=await fetch("/api/demo-otp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({destination})});const data=await res.json();if(!res.ok)throw Error(data.error);otpCode=data.demoOtp;otpExpiry=Date.now()+300000;$("demoOtpValue").textContent="••••••";$("demoOtpValue").dataset.visible="false";$("otpInput").value="";$("otpArea").classList.remove("hidden");$("otpStatus").textContent="";if(otpInterval)clearInterval(otpInterval);otpInterval=setInterval(()=>{const left=Math.max(0,otpExpiry-Date.now()),m=String(Math.floor(left/60000)).padStart(2,"0"),s=String(Math.floor(left%60000/1000)).padStart(2,"0");$("otpTimer").textContent=`Expires in ${m}:${s}`;if(!left){clearInterval(otpInterval);$("otpStatus").textContent="OTP expired. Generate a new OTP."}},500);toast("Demo OTP generated. Use the show icon to view it.")}catch(e){toast(e.message)}};
$("verifyOtp").onclick=()=>{if(Date.now()>otpExpiry)return $("otpStatus").textContent="OTP expired. Generate a new OTP.";if($("otpInput").value.trim()!==otpCode)return $("otpStatus").textContent="Invalid OTP. Please try again.";clearInterval(otpInterval);$("otpStatus").textContent="OTP validated successfully. You can now sign in.";toast("OTP validated")};
$("locationSubmit").onclick=()=>{if(!$("citySelect").value||!$("branchSelect").value)return toast("Please select both city and branch.");currentCity=$("citySelect").value;currentBranch=$("branchSelect").value;openHome()};
$("changeLocation").onclick=()=>{$("citySelect").value=currentCity;$("branchSelect").value=currentBranch;showScreen("locationScreen")};
$("menuToggle").onclick=()=>{$("sideNav").classList.remove("hidden");$("scrim").classList.remove("hidden")};$("closeNav").onclick=closeNav;$("scrim").onclick=closeNav;function closeNav(){$("sideNav").classList.add("hidden");$("scrim").classList.add("hidden")}
$("sideNav").addEventListener("click",e=>{const b=e.target.closest("[data-nav]");if(!b)return;closeNav();const n=b.dataset.nav;if(n==="cart")openCart();else showInfo(n)});
$("counterCartButton").onclick=openCart;
$("signOut").onclick=()=>{currentUserEmail="";currentUserId=null;$("receiptEmail").value="";$("receiptEmail").readOnly=false;goToLogin()};
document.addEventListener("click",e=>{const open=e.target.closest("[data-open]");if(open)openCounter(open.dataset.open);const add=e.target.closest("[data-add]");if(add)addItem(decodeURIComponent(add.dataset.add));const change=e.target.closest("[data-change]");if(change)changeQty(decodeURIComponent(change.dataset.change),Number(change.dataset.delta))});
$("browseCounters").onclick=()=>$("countersSection").scrollIntoView({behavior:"smooth"});$("backHome").onclick=openHome;$("cartBack").onclick=openHome;$("openCartFromCounter").onclick=openCart;$("checkoutBtn").onclick=()=>{if(!Object.keys(cart).length)return;$("paymentAmount").textContent=`₹${cartTotal()}`;showScreen("paymentScreen")};$("paymentBack").onclick=openCart;$("payNow").onclick=placeOrder;$("newOrder").onclick=openHome;$("printBill").onclick=()=>window.print();$("infoBack").onclick=openHome;
$("searchInput").addEventListener("input",()=>{const q=$("searchInput").value.toLowerCase();document.querySelectorAll(".counter-card").forEach(card=>card.classList.toggle("hidden",!card.textContent.toLowerCase().includes(q)));document.querySelectorAll(".recommend-card").forEach(card=>card.classList.toggle("hidden",!card.textContent.toLowerCase().includes(q)))});
//$("aiButton").onclick=()=>$("aiPanel").classList.toggle("hidden");$("closeAi").onclick=()=>$("aiPanel").classList.add("hidden");
//$("aiButton").onclick=()=>$("aiPanel").classList.toggle("hidden");$("closeAi").onclick=()=>$("aiPanel").classList.add("hidden");
