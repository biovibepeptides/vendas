(() => {
"use strict";
const $=s=>document.querySelector(s);
const money=v=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(v||0));
const cart=JSON.parse(sessionStorage.getItem("biovibe_checkout_cart")||"[]");
const supabase=window.supabase?.createClient(window.BIOVIBE_CONFIG.supabaseUrl,window.BIOVIBE_CONFIG.supabasePublishableKey);
const message=(text,ok=false)=>{const el=$("#checkout-message");el.textContent=text;el.classList.toggle("success",ok)};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(){const subtotal=cart.reduce((s,i)=>s+Number(i.price)*Number(i.quantity),0);$("#checkout-items").innerHTML=cart.map(i=>'<div class="checkout-item"><div>'+esc(i.name)+'<small>'+esc(i.variantName)+' × '+i.quantity+'</small></div><strong>'+money(i.price*i.quantity)+'</strong></div>').join("");$("#checkout-subtotal").textContent=money(subtotal);$("#checkout-total").textContent=money(subtotal);if(!cart.length){message("Seu carrinho está vazio. Volte ao catálogo para adicionar produtos.");$("#submit-order").disabled=true;}}
async function init(){if(!supabase){message("Não foi possível conectar ao sistema. Atualize a página.");return;}const {data:{session}}=await supabase.auth.getSession();if(!session){message("Para registrar seu pedido, entre ou crie sua conta primeiro. Você será direcionado à área do cliente.");$("#submit-order").textContent="Entrar ou criar conta";$("#submit-order").type="button";$("#submit-order").addEventListener("click",()=>location.href="cliente.html?redirect=checkout");return;}const {data:profile}=await supabase.from("profiles").select("full_name,phone").eq("id",session.user.id).maybeSingle();if(profile){$("#checkout-form").elements.full_name.value=profile.full_name||"";$("#checkout-form").elements.phone.value=profile.phone||"";}$("#checkout-form").elements.email.value=session.user.email||"";}
$("#checkout-form").addEventListener("submit",async event=>{event.preventDefault();if(!cart.length)return;const whatsappWindow=window.open("about:blank","_blank");if(!whatsappWindow){message("Permita a abertura de pop-ups para continuar pelo WhatsApp. Seu pedido ainda não foi registrado.");return;}const button=$("#submit-order");button.disabled=true;button.textContent="Registrando pedido…";message("");try{const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("Sua sessão expirou. Entre novamente para continuar.");const form=new FormData(event.currentTarget);const payload={full_name:String(form.get("full_name")).trim(),phone:String(form.get("phone")).trim(),email:String(form.get("email")||"").trim(),postal_code:String(form.get("postal_code")).trim(),state:String(form.get("state")).trim().toUpperCase(),street:String(form.get("street")).trim(),number:String(form.get("number")).trim(),complement:String(form.get("complement")||"").trim(),district:String(form.get("district")).trim(),city:String(form.get("city")).trim(),reference:String(form.get("reference")||"").trim(),customer_notes:String(form.get("customer_notes")||"").trim(),items:cart.map(i=>({variant_id:i.variantId,quantity:i.quantity}))};const {data,error}=await supabase.rpc("create_customer_order",{p_order:payload});if(error)throw error;const order=data?.[0]||data;if(!order?.order_id)throw new Error("O pedido foi enviado, mas não recebemos a confirmação. Consulte sua área do cliente antes de tentar novamente.");const subtotal=cart.reduce((s,i)=>s+i.price*i.quantity,0);const lines=cart.map(i=>'- '+i.name+' / '+i.variantName+' — '+i.quantity+' un. — '+money(i.price*i.quantity)).join("\n");const address=[payload.street+", "+payload.number,payload.complement,payload.district,payload.city+" - "+payload.state,"CEP "+payload.postal_code,payload.reference?"Referência: "+payload.reference:""].filter(Boolean).join("\n");const text="Olá! Acabei de registrar um pedido na Biovibe.\n\nPedido: "+order.order_number+"\n\n"+lines+"\n\nSubtotal dos produtos: "+money(subtotal)+"\nFrete: a calcular pela equipe\n\nCliente: "+payload.full_name+"\nTelefone: "+payload.phone+"\nEndereço de entrega:\n"+address+(payload.customer_notes?"\n\nObservações: "+payload.customer_notes:"")+"\n\nAguardo o cálculo do frete e as instruções para finalizar o pagamento.";sessionStorage.removeItem("biovibe_checkout_cart");message("Pedido registrado! Abrindo o WhatsApp para continuar o atendimento.",true);button.textContent="Pedido registrado";document.querySelector(".checkout-heading").hidden=true;document.querySelector(".checkout-assurance").hidden=true;document.querySelector(".checkout-layout").hidden=true;$("#confirmed-order-number").textContent=order.order_number;$("#checkout-confirmation").hidden=false;whatsappWindow.location.href="https://wa.me/"+window.BIOVIBE_CONFIG.whatsapp+"?text="+encodeURIComponent(text);}catch(error){if(whatsappWindow&&!whatsappWindow.closed)whatsappWindow.close();console.error(error);message(error.message||"Não foi possível registrar o pedido. Tente novamente.");button.disabled=false;button.textContent="Registrar pedido e continuar no WhatsApp";}});


const cepInput=$('[data-cep-mask]');
const cepButton=$('#lookup-cep');
const cepFeedback=$('#cep-feedback');
let lastCepLookup='';
const setCepFeedback=(text,type='')=>{if(!cepFeedback)return;cepFeedback.textContent=text;cepFeedback.className='cep-feedback'+(type?' '+type:'');};
async function lookupCep(){
  const digits=String(cepInput?.value||'').replace(/\D/g,'');
  if(digits.length!==8){setCepFeedback('Digite um CEP válido com 8 números.','error');cepInput?.focus();return;}
  if(cepButton?.disabled||digits===lastCepLookup)return;
  cepButton.disabled=true;
  cepButton.textContent='Buscando…';
  setCepFeedback('Consultando endereço…');
  try{
    const response=await fetch('https://viacep.com.br/ws/'+digits+'/json/');
    if(!response.ok)throw new Error('Não foi possível consultar o CEP agora.');
    const data=await response.json();
    if(data.erro)throw new Error('CEP não encontrado. Confira os números digitados.');
    lastCepLookup=digits;
    const fields={street:data.logradouro,district:data.bairro,city:data.localidade,state:data.uf};
    Object.entries(fields).forEach(([name,value])=>{
      const input=$('[name="'+name+'"]');
      if(input&&value){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}
    });
    const numberInput=$('[name="number"]');
    if(numberInput&&!numberInput.value)numberInput.focus();
    setCepFeedback('Endereço localizado! Confira os dados e informe o número.','success');
  }catch(error){
    setCepFeedback(error.message||'Falha ao consultar o CEP. Você pode preencher o endereço manualmente.','error');
  }finally{
    cepButton.disabled=false;
    cepButton.textContent='Buscar CEP';
  }
}
if(cepInput){
  const formatCep=value=>{const digits=String(value||'').replace(/\D/g,'').slice(0,8);return digits.length>5?digits.slice(0,5)+'-'+digits.slice(5):digits;};
  cepInput.addEventListener('input',()=>{
    const start=cepInput.selectionStart,before=cepInput.value;
    cepInput.value=formatCep(before);
    const delta=cepInput.value.length-before.length;
    try{cepInput.setSelectionRange(start+delta,start+delta);}catch(_){}
    if(cepInput.value.replace(/\D/g,'').length===8)lookupCep();
    else {lastCepLookup='';setCepFeedback('Digite o CEP para preencher o endereço automaticamente.');}
  });
  cepInput.addEventListener('blur',()=>{if(cepInput.value.replace(/\D/g,'').length===8&&!cepInput.dataset.cepLookedUp)lookupCep();});
  if(cepInput.value)cepInput.value=formatCep(cepInput.value);
}
if(cepButton)cepButton.addEventListener('click',lookupCep);
const stateInput=$('[name="state"]');
if(stateInput)stateInput.addEventListener('input',()=>{stateInput.value=stateInput.value.replace(/[^a-z]/gi,'').slice(0,2).toUpperCase();});
render();init();
})();